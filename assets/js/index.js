const NASA_API_KEY = "JW6mrNqdnmdkfbWgLwhW6M7jRDgNjFjjNTPWpfh";

const NASA_APOD_API_URL = `https://api.nasa.gov/planetary/apod?api_key=${NASA_API_KEY}`;
const NASA_APOD_BACKUP_API_URL =
  "https://science.nasa.gov/wp-json/wp/v2/apod-basic";

const PLANETS_API_URL =
  "https://solar-system-opendata-proxy.vercel.app/api/planets";

const UPCOMING_LAUNCHES_API_URL =
  "https://lldev.thespacedevs.com/2.3.0/launches/upcoming/?limit=10";

const getElementById = (elementId) => document.getElementById(elementId);

async function fetchJSON(url, options) {
  const response = await fetch(url, options);

  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

function formatDate(
  value,
  options = { year: "numeric", month: "short", day: "numeric" },
) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "TBD";

  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    ...options,
  });
}

function formatTime(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "TBD";

  return (
    date.toLocaleTimeString("en-US", {
      timeZone: "UTC",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }) + " UTC"
  );
}

function initializeNavigation() {
  const navigationLinks = document.querySelectorAll(".nav-link");
  const pageSections = document.querySelectorAll(".app-section");
  const sidebar = getElementById("sidebar");

  let overlay = null;

  const closeSidebar = () => {
    sidebar.classList.remove("sidebar-open");
    overlay?.remove();
    overlay = null;
  };

  getElementById("sidebar-toggle").addEventListener("click", () => {
    sidebar.classList.add("sidebar-open");

    if (overlay) return;

    overlay = document.createElement("div");
    overlay.className = "sidebar-overlay";

    overlay.addEventListener("click", closeSidebar);

    document.body.appendChild(overlay);
  });

  const activeClasses = ["bg-blue-500/10", "text-blue-400"];
  const inactiveClasses = ["text-slate-300", "hover:bg-slate-800"];

  navigationLinks.forEach((navigationLink) => {
    navigationLink.addEventListener("click", (event) => {
      event.preventDefault();

      const targetSection = navigationLink.dataset.section;

      pageSections.forEach((section) => {
        section.classList.toggle(
          "hidden",
          section.dataset.section !== targetSection,
        );
      });

      navigationLinks.forEach((link) => {
        const isActive = link === navigationLink;

        activeClasses.forEach((className) => {
          link.classList.toggle(className, isActive);
        });

        inactiveClasses.forEach((className) => {
          link.classList.toggle(className, !isActive);
        });
      });

      closeSidebar();
    });
  });
}

let apodRequest = 0;
let apodFullUrl = "";

async function fetchAstronomyPicture(date) {
  try {
    const requestURL = date
      ? `${NASA_APOD_API_URL}&date=${date}`
      : NASA_APOD_API_URL;

    const astronomyPicture = await fetchJSON(requestURL, {
      signal: AbortSignal.timeout(8000),
    });

    if (!astronomyPicture.title || astronomyPicture.title === "NASA Science") {
      throw new Error("Placeholder response");
    }

    if (astronomyPicture.media_type !== "video") {
      astronomyPicture.hdurl = astronomyPicture.hdurl || astronomyPicture.url;
    }

    return astronomyPicture;
  } catch (error) {
    console.warn("APOD main link failed, using backup:", error.message);

    const backupURL = date
      ? `${NASA_APOD_BACKUP_API_URL}/${date.slice(2).replaceAll("-", "")}`
      : `${NASA_APOD_BACKUP_API_URL}?per_page=1`;

    const responseData = await fetchJSON(backupURL);

    return Array.isArray(responseData) ? responseData[0] : responseData;
  }
}

function convertHTMLToText(html) {
  const parsedDocument = new DOMParser().parseFromString(
    html || "",
    "text/html",
  );

  return parsedDocument.body.textContent.replace(/\s+/g, " ").trim();
}

function findVideoEmbed(basicHTML) {
  const parsedDocument = new DOMParser().parseFromString(
    basicHTML || "",
    "text/html",
  );

  const videoContainer =
    parsedDocument.querySelector("center") || parsedDocument;

  const videoFileURL = videoContainer
    .querySelector("video source, video")
    ?.getAttribute("src");

  if (videoFileURL) {
    return {
      tag: "video",
      src: videoFileURL,
    };
  }

  const videoFrameURL = videoContainer
    .querySelector("iframe")
    ?.getAttribute("src");

  return videoFrameURL ? { tag: "iframe", src: videoFrameURL } : null;
}

function displayApodMedia(astronomyPicture, title) {
  const imageElement = getElementById("apod-image");

  const imageOverlay = document.querySelector(
    "#apod-image-container .group-hover\\:opacity-100",
  );

  getElementById("apod-video")?.remove();

  apodFullUrl =
    astronomyPicture.hdurl ||
    astronomyPicture.permalink ||
    astronomyPicture.url;

  if (astronomyPicture.media_type !== "video") {
    imageElement.src = astronomyPicture.hdurl;
    imageElement.alt = title;

    imageElement.classList.remove("hidden");
    imageOverlay.classList.remove("hidden");

    return;
  }

  imageElement.classList.add("hidden");
  imageOverlay.classList.add("hidden");

  const videoEmbedURL = astronomyPicture.url;

  const video =
    findVideoEmbed(astronomyPicture.basic_html) ||
    (/youtube|vimeo/.test(videoEmbedURL)
      ? { tag: "iframe", src: videoEmbedURL }
      : null);

  const mediaElement = document.createElement(video ? video.tag : "a");

  mediaElement.id = "apod-video";

  if (video) {
    mediaElement.src = video.src;
    mediaElement.className = "w-full h-full";

    if (video.tag === "video") {
      mediaElement.controls = true;
    } else {
      mediaElement.allowFullscreen = true;
    }
  } else {
    mediaElement.href = astronomyPicture.permalink || astronomyPicture.url;

    mediaElement.target = "_blank";
    mediaElement.className = "text-blue-400 font-semibold";
    mediaElement.textContent = "Watch this video on NASA";
  }

  getElementById("apod-image-container").appendChild(mediaElement);
}

function updateApodDateInput(date) {
  const dateInput = getElementById("apod-date-input");

  dateInput.value = date;

  const dateLabel = dateInput.parentElement.querySelector("span");

  dateLabel.textContent = formatDate(date);
}

async function loadAstronomyPicture(date) {
  const currentRequest = ++apodRequest;

  const loadingElement = getElementById("apod-loading");

  loadingElement.classList.remove("hidden");
  getElementById("apod-image").classList.add("hidden");

  getElementById("apod-video")?.remove();

  try {
    const astronomyPicture = await fetchAstronomyPicture(date);

    if (currentRequest !== apodRequest) return;

    if (!astronomyPicture) {
      throw new Error("Empty response");
    }

    const pictureDate = date || astronomyPicture.date;

    const pictureTitle =
      convertHTMLToText(astronomyPicture.title) ||
      "Astronomy Picture of the Day";

    const pictureExplanation = convertHTMLToText(astronomyPicture.explanation)
      .replace(/^Explanation:\s*/i, "")
      .replace(/Tomorrow's picture:.*$/i, "");

    const pictureCredit = convertHTMLToText(
      astronomyPicture.copyright || astronomyPicture.credit,
    );

    getElementById("apod-title").textContent = pictureTitle;

    getElementById("apod-explanation").textContent = pictureExplanation;

    getElementById("apod-copyright").textContent = pictureCredit;

    getElementById("apod-date").textContent =
      `Astronomy Picture of the Day - ${formatDate(pictureDate, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })}`;

    getElementById("apod-date-detail").innerHTML =
      `<i class="far fa-calendar mr-2"></i>${pictureDate}`;

    getElementById("apod-date-info").textContent = pictureDate;

    getElementById("apod-media-type").textContent =
      astronomyPicture.media_type === "video" ? "Video" : "Image";

    displayApodMedia(astronomyPicture, pictureTitle);

    updateApodDateInput(pictureDate);

    if (!date) {
      getElementById("apod-date-input").max = pictureDate;
    }
  } catch (error) {
    if (currentRequest !== apodRequest) return;

    console.error("APOD:", error);

    getElementById("apod-title").textContent =
      error.status === 404
        ? "No picture for this date"
        : "Couldn't load the picture";

    getElementById("apod-explanation").textContent =
      "Please try another date or try again later.";

    getElementById("apod-copyright").textContent = "";

    apodFullUrl = "";
  } finally {
    if (currentRequest === apodRequest) {
      loadingElement.classList.add("hidden");
    }
  }
}

function initializeApodSection() {
  getElementById("apod-date-input").addEventListener("change", (event) => {
    if (event.target.value) {
      updateApodDateInput(event.target.value);
    }
  });

  getElementById("load-date-btn").addEventListener("click", () => {
    const selectedDate = getElementById("apod-date-input").value;

    if (selectedDate) {
      loadAstronomyPicture(selectedDate);
    }
  });

  getElementById("today-apod-btn").addEventListener("click", () =>
    loadAstronomyPicture(),
  );

  document
    .querySelector("#apod-image-container button")
    .addEventListener("click", () => {
      if (apodFullUrl) {
        window.open(apodFullUrl, "_blank");
      }
    });

  loadAstronomyPicture();
}

const LAUNCHES_CACHE_KEY = "cosmos-launches";
const LAUNCHES_CACHE_DURATION = 60 * 60 * 1000;

async function fetchUpcomingLaunches() {
  let cachedLaunches = null;

  try {
    cachedLaunches = JSON.parse(localStorage.getItem(LAUNCHES_CACHE_KEY));
  } catch {}

  if (
    cachedLaunches?.url === UPCOMING_LAUNCHES_API_URL &&
    Date.now() - cachedLaunches.time < LAUNCHES_CACHE_DURATION
  ) {
    return cachedLaunches.results;
  }

  try {
    const { results } = await fetchJSON(UPCOMING_LAUNCHES_API_URL);

    try {
      localStorage.setItem(
        LAUNCHES_CACHE_KEY,
        JSON.stringify({
          url: UPCOMING_LAUNCHES_API_URL,
          time: Date.now(),
          results,
        }),
      );
    } catch {}

    return results;
  } catch (error) {
    if (cachedLaunches?.url === UPCOMING_LAUNCHES_API_URL) {
      return cachedLaunches.results;
    }

    throw error;
  }
}

function formatLaunchInformation(launchData) {
  const launchStatus = launchData.status?.abbrev || "TBD";

  const statusColor =
    launchStatus === "Go" || launchStatus === "Success"
      ? "green"
      : launchStatus === "TBC"
        ? "yellow"
        : "blue";

  const launchImage =
    launchData.image?.image_url ||
    (typeof launchData.image === "string" ? launchData.image : "");

  return {
    name: launchData.name,
    status: launchStatus,
    color: statusColor,
    image: launchImage,
    provider: launchData.launch_service_provider?.name || "Unknown",
    rocket: launchData.rocket?.configuration?.name || "Unknown",
    date: formatDate(launchData.net),
    time: formatTime(launchData.net),
    pad: launchData.pad?.location?.name || launchData.pad?.name || "Unknown",
    country:
      launchData.pad?.country?.name ||
      launchData.pad?.location?.country?.name ||
      "Unknown",
    description:
      launchData.mission?.description || "No mission description yet.",
    days: Math.max(
      0,
      Math.ceil((new Date(launchData.net) - Date.now()) / 86400000),
    ),
  };
}

const createRocketPlaceholder = (size) =>
  `<i class="fas fa-rocket ${size} text-slate-700"></i>`;

function createFeaturedLaunchCard(launchDetails) {
  const createInfoBox = (iconClass, label, value) => `
    <div class="bg-slate-900/50 rounded-xl p-4">
      <p class="text-xs text-slate-400 mb-1 flex items-center gap-2">
        <i class="fas ${iconClass}"></i>${label}
      </p>
      <p class="font-semibold text-sm">${value}</p>
    </div>`;

  return `
  <div class="relative bg-slate-800/30 border border-slate-700 rounded-3xl overflow-hidden group hover:border-blue-500/50 transition-all">
    <div class="relative grid grid-cols-1 lg:grid-cols-2 gap-6 p-8">
      <div>
        <div class="flex items-center gap-3 mb-4">
          <span class="px-4 py-1.5 bg-blue-500/20 text-blue-400 rounded-full text-sm font-semibold flex items-center gap-2">
            <i class="fas fa-star"></i>Featured Launch
          </span>
          <span class="px-4 py-1.5 bg-blue-500/20 text-blue-400 rounded-full text-sm font-semibold">
            ${launchDetails.status}
          </span>
        </div>

        <h3 class="text-3xl font-bold mb-3 leading-tight">
          ${launchDetails.name}
        </h3>

        <div class="flex flex-col xl:flex-row xl:items-center gap-4 mb-6 text-slate-400">
          <div class="flex items-center gap-2">
            <i class="fas fa-building"></i>
            <span>${launchDetails.provider}</span>
          </div>

          <div class="flex items-center gap-2">
            <i class="fas fa-rocket"></i>
            <span>${launchDetails.rocket}</span>
          </div>
        </div>

        <div class="inline-flex items-center gap-3 px-6 py-3 bg-linear-to-r from-blue-500/20 to-purple-500/20 rounded-xl mb-6">
          <i class="fas fa-clock text-2xl text-blue-400"></i>
          <div>
            <p class="text-2xl font-bold text-blue-400">${launchDetails.days}</p>
            <p class="text-xs text-slate-400">Days Until Launch</p>
          </div>
        </div>

        <div class="grid xl:grid-cols-2 gap-4 mb-6">
          ${createInfoBox("fa-calendar", "Launch Date", launchDetails.date)}
          ${createInfoBox("fa-clock", "Launch Time", launchDetails.time)}
          ${createInfoBox("fa-map-marker-alt", "Location", launchDetails.pad)}
          ${createInfoBox("fa-globe", "Country", launchDetails.country)}
        </div>

        <p class="text-slate-300 leading-relaxed">
          ${launchDetails.description}
        </p>
      </div>

      <div class="relative min-h-[400px] rounded-2xl overflow-hidden bg-slate-900/50 flex items-center justify-center">
        ${
          launchDetails.image
            ? `<img class="absolute inset-0 w-full h-full object-cover" src="${launchDetails.image}" alt="${launchDetails.name}">`
            : createRocketPlaceholder("text-6xl")
        }
      </div>
    </div>
  </div>`;
}

function createLaunchCard(launchDetails) {
  const createInfoRow = (iconClass, value) => `
    <div class="flex items-center gap-2 text-sm">
      <i class="fas ${iconClass} text-slate-500 w-4"></i>
      <span class="text-slate-300 line-clamp-1">${value}</span>
    </div>`;

  const statusBadgeClass = {
    green: "text-green-400",
    yellow: "text-yellow-400",
    blue: "text-blue-400",
  }[launchDetails.color];

  return `
  <div class="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden hover:border-blue-500/30 transition-all group">
    <div class="relative h-48 bg-slate-900/50 flex items-center justify-center">
      ${
        launchDetails.image
          ? `<img class="w-full h-full object-cover" loading="lazy" src="${launchDetails.image}" alt="${launchDetails.name}">`
          : createRocketPlaceholder("text-5xl")
      }

      <div class="absolute top-3 right-3">
        <span class="px-3 py-1 bg-slate-900/95 ${statusBadgeClass} rounded-full text-xs font-semibold">
          ${launchDetails.status}
        </span>
      </div>
    </div>

    <div class="p-5">
      <div class="mb-3">
        <h4 class="font-bold text-lg mb-2 line-clamp-2 group-hover:text-blue-400 transition-colors">
          ${launchDetails.name}
        </h4>

        <p class="text-sm text-slate-400 flex items-center gap-2">
          <i class="fas fa-building text-xs"></i>
          ${launchDetails.provider}
        </p>
      </div>

      <div class="space-y-2">
        ${createInfoRow("fa-calendar", launchDetails.date)}
        ${createInfoRow("fa-clock", launchDetails.time)}
        ${createInfoRow("fa-rocket", launchDetails.rocket)}
        ${createInfoRow("fa-map-marker-alt", launchDetails.pad)}
      </div>
    </div>
  </div>`;
}

async function loadUpcomingLaunches() {
  const featuredLaunchContainer = getElementById("featured-launch");

  const launchesGridContainer = getElementById("launches-grid");

  featuredLaunchContainer.innerHTML = "";

  launchesGridContainer.innerHTML = `
    <p class="col-span-full text-center text-slate-400 py-12">
      <i class="fas fa-spinner fa-spin mr-2"></i>
      Loading launches...
    </p>`;

  try {
    const launches = (await fetchUpcomingLaunches()).map(
      formatLaunchInformation,
    );

    if (!launches.length) {
      throw new Error("No launches");
    }

    featuredLaunchContainer.innerHTML = createFeaturedLaunchCard(launches[0]);

    launchesGridContainer.innerHTML = launches
      .slice(1)
      .map(createLaunchCard)
      .join("");

    getElementById("launches-count").textContent =
      `${launches.length} Launches`;

    getElementById("launches-count-mobile").textContent = launches.length;
  } catch (error) {
    console.error("Launches:", error);

    const errorMessage =
      error.status === 429
        ? "Too many requests. Try again later."
        : "Couldn't load launches.";

    launchesGridContainer.innerHTML = `
      <p class="col-span-full text-center text-red-400 py-12">
        ${errorMessage}
      </p>`;

    getElementById("launches-count").textContent = "0 Launches";
    getElementById("launches-count-mobile").textContent = "0";
  }
}

const ASTRONOMICAL_UNIT_KM = 149597870.7;
const EARTH_MASS_KG = 5.972e24;

const planets = new Map();

function formatNumber(value, maximumFractionDigits = 2) {
  return Number.isFinite(value)
    ? value.toLocaleString("en-US", {
        maximumFractionDigits,
      })
    : "N/A";
}

function formatNumberWithUnit(value, unit, maximumFractionDigits = 2) {
  return Number.isFinite(value)
    ? `${formatNumber(value, maximumFractionDigits)}${unit}`
    : "N/A";
}

function formatMillionKilometers(value) {
  return value ? `${formatNumber(value / 1e6, 1)}M km` : "N/A";
}

function calculatePlanetMass(planetData) {
  return planetData.mass
    ? planetData.mass.massValue * 10 ** planetData.mass.massExponent
    : NaN;
}

function getPlanetKey(planetData) {
  return [...document.querySelectorAll(".planet-card")]
    .map((planetCard) => planetCard.dataset.planetId)
    .find((planetId) =>
      `${planetData.englishName} ${planetData.name}`
        .toLowerCase()
        .includes(planetId),
    );
}

function formatOrbitalPeriod(orbitalPeriodDays) {
  if (!orbitalPeriodDays) return "N/A";

  return orbitalPeriodDays > 1000
    ? `${formatNumber(orbitalPeriodDays / 365.25, 1)} years`
    : `${formatNumber(orbitalPeriodDays)} days`;
}

function displayPlanetDetails(planetId) {
  const planetData = planets.get(planetId);

  if (!planetData) return;

  const updateTextContent = (elementId, value) => {
    getElementById(elementId).textContent = value;
  };

  const planetCardImage = document.querySelector(
    `.planet-card[data-planet-id="${planetId}"] img`,
  );

  getElementById("planet-detail-image").src =
    planetData.image || planetCardImage.src;

  getElementById("planet-detail-image").alt = planetId;

  updateTextContent(
    "planet-detail-name",
    planetId[0].toUpperCase() + planetId.slice(1),
  );

  updateTextContent(
    "planet-detail-description",
    planetData.description || "No description available.",
  );

  updateTextContent(
    "planet-distance",
    formatMillionKilometers(planetData.semimajorAxis),
  );

  updateTextContent(
    "planet-radius",
    formatNumberWithUnit(planetData.meanRadius, " km", 0),
  );

  updateTextContent(
    "planet-mass",
    planetData.mass
      ? `${formatNumber(planetData.mass.massValue)} × 10^${planetData.mass.massExponent} kg`
      : "N/A",
  );

  updateTextContent(
    "planet-density",
    formatNumberWithUnit(planetData.density, " g/cm³"),
  );

  updateTextContent(
    "planet-orbital-period",
    formatOrbitalPeriod(planetData.sideralOrbit),
  );

  updateTextContent(
    "planet-rotation",
    planetData.sideralRotation
      ? `${formatNumber(Math.abs(planetData.sideralRotation))} hours${planetData.sideralRotation < 0 ? " (retrograde)" : ""}`
      : "N/A",
  );

  updateTextContent("planet-moons", planetData.moons?.length ?? 0);

  updateTextContent(
    "planet-gravity",
    formatNumberWithUnit(planetData.gravity, " m/s²"),
  );

  updateTextContent(
    "planet-discoverer",
    planetData.discoveredBy || "Known since antiquity",
  );

  updateTextContent(
    "planet-discovery-date",
    planetData.discoveryDate || "Ancient",
  );

  updateTextContent("planet-body-type", planetData.bodyType || "Planet");

  updateTextContent(
    "planet-volume",
    planetData.vol
      ? `${formatNumber(planetData.vol.volValue)} × 10^${planetData.vol.volExponent} km³`
      : "N/A",
  );

  updateTextContent(
    "planet-perihelion",
    formatMillionKilometers(planetData.perihelion),
  );

  updateTextContent(
    "planet-aphelion",
    formatMillionKilometers(planetData.aphelion),
  );

  updateTextContent(
    "planet-eccentricity",
    formatNumber(planetData.eccentricity, 4),
  );

  updateTextContent(
    "planet-inclination",
    formatNumberWithUnit(planetData.inclination, "°"),
  );

  updateTextContent(
    "planet-axial-tilt",
    formatNumberWithUnit(planetData.axialTilt, "°"),
  );

  updateTextContent(
    "planet-temp",
    planetData.avgTemp
      ? `${formatNumber(planetData.avgTemp - 273.15, 0)}°C`
      : "N/A",
  );

  updateTextContent(
    "planet-escape",
    planetData.escape
      ? `${formatNumber(planetData.escape / 1000, 1)} km/s`
      : "N/A",
  );

  getElementById("planet-facts").innerHTML = [
    `Mass is ${formatNumber(calculatePlanetMass(planetData) / EARTH_MASS_KG, 3)} times Earth's`,
    `Average distance from the Sun: ${formatNumber(planetData.semimajorAxis / ASTRONOMICAL_UNIT_KM)} AU`,
    `Number of known moons: ${planetData.moons?.length ?? 0}`,
  ]
    .map(
      (planetFact) => `
        <li class="flex items-start">
          <i class="fas fa-check text-green-400 mt-1 mr-2"></i>
          <span class="text-slate-300">${planetFact}</span>
        </li>
      `,
    )
    .join("");
}

function renderPlanetComparison() {
  const createComparisonCell = (value) => `
    <td class="px-4 md:px-6 py-3 md:py-4 text-slate-300 text-sm md:text-base whitespace-nowrap">
      ${value}
    </td>`;

  getElementById("planet-comparison-tbody").innerHTML = [...planets.entries()]
    .sort(
      ([, firstPlanet], [, secondPlanet]) =>
        firstPlanet.semimajorAxis - secondPlanet.semimajorAxis,
    )
    .map(
      ([planetId, planetData]) => `
      <tr class="hover:bg-slate-800/30 transition-colors">
        <td class="px-4 md:px-6 py-3 md:py-4 sticky left-0 bg-slate-800 z-10 font-semibold whitespace-nowrap">
          ${planetId[0].toUpperCase() + planetId.slice(1)}
        </td>
        ${createComparisonCell(formatNumber(planetData.semimajorAxis / ASTRONOMICAL_UNIT_KM))}
        ${createComparisonCell(formatNumber(planetData.meanRadius * 2, 0))}
        ${createComparisonCell(formatNumber(calculatePlanetMass(planetData) / EARTH_MASS_KG, 3))}
        ${createComparisonCell(formatOrbitalPeriod(planetData.sideralOrbit))}
        ${createComparisonCell(planetData.moons?.length ?? 0)}
        ${createComparisonCell(planetData.type || "N/A")}
      </tr>
    `,
    )
    .join("");
}

async function loadPlanetData() {
  try {
    const { bodies } = await fetchJSON(PLANETS_API_URL);

    bodies.forEach((planetData) => {
      const planetId = getPlanetKey(planetData);

      if (planetId) {
        planets.set(planetId, planetData);
      }
    });

    renderPlanetComparison();
    displayPlanetDetails("earth");
  } catch (error) {
    console.error("Planets:", error);

    const errorMessage = document.createElement("p");

    errorMessage.className = "text-red-400 text-sm mb-4";

    errorMessage.textContent =
      "Couldn't load live planet data. Showing saved values.";

    getElementById("planets-grid").before(errorMessage);
  }
}

function initializePlanetsSection() {
  document.querySelectorAll(".planet-card").forEach((planetCard) => {
    planetCard.addEventListener("click", () => {
      displayPlanetDetails(planetCard.dataset.planetId);
    });
  });

  loadPlanetData();
}

initializeNavigation();
initializeApodSection();
loadUpcomingLaunches();
initializePlanetsSection();
