const [Map, MapView] = await $arcgis.import([
  "@arcgis/core/Map.js",
  "@arcgis/core/views/MapView.js",
]);

const BasemapGallery = await $arcgis.import(
  "@arcgis/core/widgets/BasemapGallery.js",
);

const FeatureLayer = await $arcgis.import(
  "@arcgis/core/layers/FeatureLayer.js",
);

const mainMap = new Map({
  basemap: "topo-vector",
});

const [GraphicsLayer, Graphic] = await $arcgis.import([
  "@arcgis/core/layers/GraphicsLayer.js",
  "@arcgis/core/Graphic.js",
]);

const view = new MapView({
  container: "mapDiv",
  map: mainMap,
  center: [-84.549, 33.956], // longitude, latitude
  zoom: 14,
});

view.popup.dockEnabled = true;

view.popup.dockOptions = {
  position: "top-right",
  breakpoint: false,
};

// City of Marietta Boundary
const cityBoundary = new FeatureLayer({
  url: "https://services2.arcgis.com/OKqf9cl3ItPM5Rid/ArcGIS/rest/services/City_Limits_72971/FeatureServer/8",
  title: "City Boundary",
});

mainMap.add(cityBoundary);

// Marietta Parcel Layer
const parcelSymbol = {
  type: "simple-fill", // autocasts as new SimpleRenderer()
  color: [49, 130, 189, 0.75],
  style: "solid",
  outline: {
    color: "white",
    width: 1,
  },
};

// Parcel Render
const parcelRenderer = {
  type: "simple",
  symbol: parcelSymbol,
};

// Define a pop-up for Trailheads
const parcelPopups = {
  title: "Parcel: {PARCEL}",
  content:
    //"<b>City:</b> {CITY_JUR}<br><b>Cross Street:</b> {X_STREET}<br><b>Parking:</b> {PARKING}<br><b>Elevation:</b> {ELEV_FT} ft",
    "<table><tr><th><b>Parcel ID</b></th><td>{PARCEL}</td></tr><tr><th><b>Property Address</b></th><td>{ADDRESS}</td></tr><tr><th><b>City</b></th><td>{CITY}</td></tr><tr><th><b>Zoning</b></th><td>{ZONING}</td></tr></table>",
};

const parcelLayer = new FeatureLayer({
  url: "https://services2.arcgis.com/OKqf9cl3ItPM5Rid/arcgis/rest/services/Parcels_Public_View/FeatureServer/138",
  title: "Parcels",
  renderer: parcelRenderer,
  popupTemplate: parcelPopups,
  outFields: ["ZONING", "ACREAGE", "Shape__Area"],
  opacity: 0.75,
});

mainMap.add(parcelLayer);

// parcelLayer.when(function () {
//   console.table(
//     parcelLayer.fields.map(function (fields) {
//       return {
//         name: fields.name,
//         alias: fields.alias,
//         type: fields.type,
//       };
//     }),
//   );
// });

// Render for Flood Zones
function floodZoneSymbol(value, color) {
  return {
    value: value,
    symbol: {
      color: color,
      type: "simple-fill",
      style: "solid",
      outline: {
        color: [70, 100, 130, 0.5],
        width: 0.5,
      },
    },
    label: value,
  };
}

const floodLayer = new FeatureLayer({
  url: "https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28",
  title: "FEMA Flood Zones",
  visible: false,
});

const wetlandsLayer = new FeatureLayer({
  url: "https://fwspublicservices.wim.usgs.gov/wetlandsmapservice/rest/services/Wetlands/MapServer/0",
  title: "National Wetlands Inventory",
  visible: false,
});

mainMap.add(floodLayer);

mainMap.add(wetlandsLayer);

let activeSelectedGraphic = null;

const zoningDescriptions = {
  R1: "Single-Family Residential/Agriculture (1 unit/acre)",
  R2: "Single-Family Residential (2 units/acre)",
  R3: "Single-Family Residential (3 units/acre)",
  R4: "Single-Family Residential (4 units/acre)",
  RA4: "Single-Family Residential-Attached (4 units/acre)",
  RA6: "Single-Family Residential-Attached (6 units/acre)",
  RA8: "Single-Family Residential-Attached (8 units/acre)",
  OI: "Office Institutional",
  RRC: "Regional Retail Commercial",
  CRC: "Community Retail Commercial",
  MHP: "Mobile Home Park",
  PRDSF: "Planned Residential Development (single-family)",
  RM8: "Multi-Family Residential (8 units/acre)",
  RM10: "Multi-Family Residential (10 units/acre)",
  RM12: "Multi-Family Residential (12 units/acre)",
  RHR: "Residential High-Rise",
  PRDMF: "Planned Residential Development (multi-family)",
  NRC: "Neighborhood Retail Commercial",
  CBD: "Central Business District",
  PCD: "Planned Commercial Development",
  MXD: "Mixed-Use Development",
  OIT: "Office Institution Transitional",
  LRO: "Low-Rise Office",
  OS: "Office Services",
  OHR: "Office High-Rise",
  LI: "Light Industrial",
  HI: "Heavy Industrial",
  PID: "Planned Industrial Development",
  RRX: "Railroads and Railroad Crossings",
};

const zoningRules = {
  // Section 708.01 - R-1
  R1: {
    detachedSingleFamilyPermitted: true,
    minimumLotSize: 25000,
  },

  // Section 708.02 - R-2
  R2: {
    detachedSingleFamilyPermitted: true,
    minimumLotSize: 15000,
  },

  // Section 708.03 - R-3
  R3: {
    detachedSingleFamilyPermitted: true,
    minimumLotSize: 10000,
  },

  // Section 708.04 - R4
  R4: {
    detachedSingleFamilyPermitted: true,
    minimumLotSize: 7500,
  },
};

// Track the active parcel screening request
let activeScreeningRequestId = 0;

const chooseAnotherParcelButton = document.getElementById(
  "chooseAnotherParcel",
);

console.log(chooseAnotherParcelButton);

chooseAnotherParcelButton.addEventListener("click", function () {
  // Invalidate previous screening requests
  activeScreeningRequestId++;

  console.log("Reset Request ID:", activeScreeningRequestId);

  console.log("Choose Another Parcel clicked");

  parcelLayer.visible = true;
  view.graphics.removeAll();

  view.closePopup();

  document.getElementById("zoningScreeningResult").textContent =
    "Zoning: Select a parcel to view zoning information.";

  document.getElementById("zoningCompatibilityResult").textContent =
    "Zoning compatibility: Not yet evaluated.";

  document.getElementById("floodScreeningResult").textContent =
    "Select a parcel to begin screening.";

  document.getElementById("wetlandsScreeningResult").textContent =
    "Wetlands: Not yet evaluated.";

  //prettier-ignore
  view.goTo({
      center: [-84.549, 33.956], // longitude, latitude
      zoom: 14,
    })
    .catch(function (error) {
      if (error.name !== "AbortError") {
        console.error("Reset navigation failed:", error);
      }
    });

  chooseAnotherParcelButton.hidden = true;
});

view.on("click", async (event) => {
  // Assign a unique identifier to this screening request
  activeScreeningRequestId++;
  const screeningRequestId = activeScreeningRequestId;

  console.log("Screening Request ID:", screeningRequestId);

  const hitTestStore = await view.hitTest(event, {
    include: [parcelLayer],
  });

  // Ignore outdated hitTest responses
  if (screeningRequestId !== activeScreeningRequestId) {
    console.log("Outdated hitTest response ignored.");
    return;
  }

  if (hitTestStore.results.length > 0) {
    console.log(hitTestStore);

    const parcelObjectID = hitTestStore.results[0].graphic.attributes.OBJECTID;
    console.log("Selected Parcel ObjectID:", parcelObjectID);

    const parcelQuery = parcelLayer.createQuery();

    parcelQuery.objectIds = [parcelObjectID];
    parcelQuery.returnGeometry = true;

    console.log(parcelQuery);

    let parcelQueryResults;

    // Retrieve original parcel geometry and handle service query failures
    try {
      parcelQueryResults = await parcelLayer.queryFeatures(parcelQuery);
      console.log("Parcel Query Results:", parcelQueryResults);
    } catch (error) {
      console.error("Parcel query failed:", error);

      document.getElementById("floodScreeningResult").textContent =
        "Unable to screen parcel. Parcel geometry unavailable.";

      document.getElementById("zoningScreeningResult").textContent =
        "Zoning screening not completed.";

      document.getElementById("zoningCompatibilityResult").textContent =
        "Zoning compatibility: Screening not completed.";

      document.getElementById("lotSizeScreeningResult").textContent =
        "Lot size: Screening not completed.";

      document.getElementById("wetlandsScreeningResult").textContent =
        "Wetlands: Screening not completed.";

      view.graphics.removeAll();

      return;
    }

    // Gaurd Clause for missing geometry array
    if (parcelQueryResults.features.length === 0) {
      console.warn("No parcel feature returned");

      document.getElementById("floodScreeningResult").textContent =
        "Unable to screen parcel. Parcel geometry unavailable.";

      document.getElementById("zoningCompatibilityResult").textContent =
        "Zoning compatibility: Screening not completed.";

      document.getElementById("zoningScreeningResult").textContent =
        "Zoning screening not completed.";

      document.getElementById("lotSizeScreeningResult").textContent =
        "Lot size: Screening not completed.";

      document.getElementById("wetlandsScreeningResult").textContent =
        "Wetlands: Screening not completed.";

      view.graphics.removeAll();

      return;
    }

    const originalParcelGeometry = parcelQueryResults.features[0].geometry;

    console.log(`Original Parcel Geometry: ${originalParcelGeometry}`);

    // Gaurd clause for missing geometry
    if (!originalParcelGeometry) {
      console.warn("Parcel feature returned without geometry.");

      document.getElementById("floodScreeningResult").textContent =
        "Unable to screen parcel. Parcel geometry unavailable.";

      document.getElementById("zoningScreeningResult").textContent =
        "Zoning screening not completed.";

      document.getElementById("zoningCompatibilityResult").textContent =
        "Zoning compatibility: Screening not completed.";

      document.getElementById("lotSizeScreeningResult").textContent =
        "Lot size: Screening not completed.";

      document.getElementById("wetlandsScreeningResult").textContent =
        "Wetlands: Screening not completed.";

      view.graphics.removeAll();

      return;
    }

    const parcelZoning = hitTestStore.results[0].graphic.attributes.ZONING;

    const parcelAcreage = hitTestStore.results[0].graphic.attributes.ACREAGE;

    console.log(`Parcel Acreage: ${parcelAcreage}`);

    const parcelSquareFeet = parcelAcreage * 43560;

    console.log("Parcel Square Feed:", parcelSquareFeet);

    // Retrieve geometry-related area for acreage verification
    const parcelShapeArea =
      hitTestStore.results[0].graphic.attributes.Shape__Area;

    console.log("Parcel Shape Area:", parcelShapeArea);

    const hasValidParcelArea =
      Number.isFinite(parcelAcreage) && parcelAcreage > 0;

    console.log("Valid Parcel Area:", hasValidParcelArea);

    // Validare secondary parcel area management
    const hasValidShapeArea =
      Number.isFinite(parcelShapeArea) && parcelShapeArea > 0;

    console.log("Valid Shape Area:", hasValidShapeArea);

    console.log(hitTestStore.results[0].graphic.attributes);
    console.log(parcelZoning);

    const zoningDescription = zoningDescriptions[parcelZoning];

    const parcelZoningRules = zoningRules[parcelZoning];

    console.log("Applicable Zoning Rules:", parcelZoningRules);

    // PERMITTED LAND USE CONDITIONAL
    if (parcelZoningRules === undefined) {
      document.getElementById("zoningCompatibilityResult").textContent =
        "Zoning compatibility: Screening rules unavailable.";
    } else if (parcelZoningRules.detachedSingleFamilyPermitted === true) {
      document.getElementById("zoningCompatibilityResult").textContent =
        "Zoning compatibility: Detached single-family dwellings are permitted.";
    } else if (parcelZoningRules.detachedSingleFamilyPermitted === false) {
      document.getElementById("zoningCompatibilityResult").textContent =
        "Zoning compatibility: Detached single-family dwellings are not permitted.";
    } else {
      document.getElementById("zoningCompatibilityResult").textContent =
        "Zoning compatibility: Requires verification.";
    }

    //MINIMUM LOT SIZE CONDITIONAL
    if (
      parcelZoningRules === undefined ||
      !Number.isFinite(parcelZoningRules.minimumLotSize) ||
      parcelZoningRules.minimumLotSize <= 0
    ) {
      document.getElementById("lotSizeScreeningResult").textContent =
        "Lot size: Requirements unavailable.";
    } else if (!hasValidParcelArea || !hasValidShapeArea) {
      document.getElementById("lotSizeScreeningResult").textContent =
        "Lot size: Parcel area requires verification.";
    } else {
      const acreageMeetsMinimum =
        parcelSquareFeet >= parcelZoningRules.minimumLotSize;

      const shapeAreaMeetsMinimum =
        parcelShapeArea >= parcelZoningRules.minimumLotSize;

      if (acreageMeetsMinimum !== shapeAreaMeetsMinimum) {
        document.getElementById("lotSizeScreeningResult").textContent =
          "Lot size: Conflicting area measurements. Further verification needed.";
      } else if (acreageMeetsMinimum) {
        document.getElementById("lotSizeScreeningResult").textContent =
          `Lot size: ${parcelSquareFeet.toFixed(2)} sq. ft. meets the minimum requirement of ${parcelZoningRules.minimumLotSize} sq. ft.`;
      } else {
        document.getElementById("lotSizeScreeningResult").textContent =
          `Lot size: ${parcelSquareFeet.toFixed(2)} sq. ft. is below the minimum requirement of ${parcelZoningRules.minimumLotSize} sq. ft. Further investigation needed.`;
      }
    }

    if (zoningDescription !== undefined) {
      document.getElementById("zoningScreeningResult").textContent =
        `Zoning: ${parcelZoning} - ${zoningDescription}`;
    } else {
      document.getElementById("zoningScreeningResult").textContent =
        `Zoning: ${parcelZoning || "Unavailable"} - Description requires verification.`;
    }

    // Configure floodlayer spatial query
    const queryParams = floodLayer.createQuery();
    queryParams.geometry = originalParcelGeometry;
    queryParams.spatialRelationship = "intersects";

    // Configure wetlands spatial query
    const wetlandsQuery = wetlandsLayer.createQuery();
    wetlandsQuery.geometry = originalParcelGeometry;
    wetlandsLayer.spatialRelationship = "intersects";
    wetlandsQuery.outFields = ["OBJECTID", "ATTRIBUTE", "WETLAND_TYPE"];
    wetlandsQuery.returnGeometry = true;

    console.log("Wetlands Query:", wetlandsQuery);

    // Execute wetlands spatial query
    wetlandsLayer
      .queryFeatures(wetlandsQuery)
      .then(function (wetlandsResults) {
        console.log("Wetlands Results:", wetlandsResults);
        console.log("Wetlands Feature Count:", wetlandsResults.features.length);

        // Initiate habitat screening flags
        let hasWetland = false;
        let hasAquaticHabitat = false;
        let hasUnclassifiedHabitat = false;

        // Inspect returned habitat classifications
        wetlandsResults.features.forEach(function (feature) {
          const wetlandType = feature.attributes.WETLAND_TYPE;

          console.log("Wetland Type:", wetlandType);
          console.log("Habitat Code:", feature.attributes.ATTRIBUTE);

          if (
            wetlandType === "Freshwater Emergent Wetland" ||
            wetlandType === "Freshwater Forested/Shrub Wetland" ||
            wetlandType === "Estuarine and Marine Wetland"
          ) {
            hasWetland = true;
          } else if (
            wetlandType === "Freshwater Pond" ||
            wetlandType === "Lake" ||
            wetlandType === "Riverine" ||
            wetlandType === "Estuarine and Marine Deepwater"
          ) {
            hasAquaticHabitat = true;
          } else {
            hasUnclassifiedHabitat = true;
          }
        });

        console.log("Has Wetland:", hasWetland);
        console.log("Has Aquatic Habitat:", hasAquaticHabitat);
        console.log("Has Unclassified Habitat:", hasUnclassifiedHabitat);

        // Initialize habitat screening messages
        const wetlandsMessages = [];

        if (hasWetland) {
          wetlandsMessages.push("Mapped wetland intersection identified.");
        }

        if (hasAquaticHabitat) {
          wetlandsMessages.push(
            "Mapped aquatic habitat intersection identified.",
          );
        }

        if (hasUnclassifiedHabitat) {
          wetlandsMessages.push(
            "Habitat classification requires verification.",
          );
        }

        if (wetlandsResults.exceededTransferLimit === true) {
          wetlandsMessages.push(
            "Screening results are incomplete. Further verification needed.",
          );
        } else if (wetlandsResults.features.length === 0) {
          wetlandsMessages.push("No mapped habitat intersection identified.");
        }

        console.log("Wetlands Messages:", wetlandsMessages);

        document.getElementById("wetlandsScreeningResult").textContent =
          "Wetlands: " + wetlandsMessages.join(" ");
      })
      .catch(function (error) {
        console.error("Wetlands query failed:", error);

        document.getElementById("wetlandsScreeningResult").textContent =
          "Wetlands: Screening unavailable. Further verification needed.";
      });

    floodLayer
      .queryFeatures(queryParams)
      .then(function (results) {
        // prints the array of result graphics to the console
        console.log(results.features);
        console.log(`FEMA feature count: ${results.features.length}`);

        view.graphics.removeAll();

        const parcelPolygon = new Graphic({
          geometry: originalParcelGeometry,
          symbol: {
            type: "simple-fill",
            color: [255, 255, 0, 0.05],
            style: "solid",
            outline: {
              color: [0, 255, 255],
              width: 2,
            },
          },
        });

        console.log(results.features[0]);

        let graphicVar = [];
        let hasFloodHazard = false;

        for (let i = 0; i < results.features.length; i++) {
          if (
            results.features[i].attributes.FLD_ZONE === "AE" &&
            results.features[i].attributes.ZONE_SUBTY === "FLOODWAY"
          ) {
            hasFloodHazard = true;
            results.features[i].symbol = {
              type: "simple-fill",
              style: "cross",
              color: "red",
              outline: {
                color: [255, 255, 255, 0.5],
                width: 0.5,
              },
            };

            graphicVar.push(results.features[i]);
          } else if (results.features[i].attributes.FLD_ZONE === "AE") {
            hasFloodHazard = true;
            results.features[i].symbol = {
              type: "simple-fill",
              style: "solid",
              color: [255, 165, 0, 0.7],
              outline: {
                color: [255, 255, 255, 0.5],
                width: 0.5,
              },
            };

            graphicVar.push(results.features[i]);
          } else if (
            results.features[i].attributes.FLD_ZONE === "X" &&
            results.features[i].attributes.ZONE_SUBTY ===
              "0.2 PCT ANNUAL CHANCE FLOOD HAZARD"
          ) {
            hasFloodHazard = true;
            results.features[i].symbol = {
              type: "simple-fill",
              style: "solid",
              color: [179, 157, 219, 0.8],
              outline: {
                color: [255, 255, 255, 0.5],
                width: 0.5,
              },
            };
            graphicVar.push(results.features[i]);
          }

          // graphicVar.push(results.features[i]);

          console.log(i, results.features[i].attributes.FLD_ZONE);
        }

        if (results.features.length === 0) {
          document.getElementById("floodScreeningResult").textContent =
            "No FEMA flood hazard features returned for this parcel. Data coverage may require verification.";
        } else if (hasFloodHazard === true) {
          console.log("Potential Constraint - Further Investigation Needed");
          document.getElementById("floodScreeningResult").textContent =
            "Potential Constraint - Further Investigation Needed";
        } else {
          document.getElementById("floodScreeningResult").textContent =
            "No qualifying mapped flood hazard intersection indentified.";
        }

        view.graphics.addMany(graphicVar);
        view.graphics.add(parcelPolygon);

        parcelLayer.visible = false;

        view
          .goTo(originalParcelGeometry.extent.expand(2))
          .catch(function (error) {
            if (error.name !== "AbortError") {
              console.error("Parcel navigation failed:", error);
            }
          });

        chooseAnotherParcelButton.hidden = false;
      })
      .catch(function (error) {
        console.log(error);

        document.getElementById("floodScreeningResult").textContent =
          "The FEMA service could not be completed.";
      });
  } else {
    console.log("No Parcel Found!!!");
  }
});
