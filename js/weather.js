// ===== Weather App =====
// Uses UAPI Weather for current conditions + 3-day forecast (by city name).
// Uses Open-Meteo Geocoding to detect ambiguous city names worldwide.
(function () {
  var form = document.getElementById("weatherForm");
  var cityInput = document.getElementById("cityInput");
  var searchBtn = document.getElementById("searchBtn");
  var statusEl = document.getElementById("weatherStatus");
  var candidatesSection = document.getElementById("candidates");
  var candidatesList = document.getElementById("candidatesList");
  var card = document.getElementById("weatherCard");
  var iconEl = document.getElementById("weatherIcon");
  var cityEl = document.getElementById("weatherCity");
  var tempEl = document.getElementById("weatherTemp");
  var condEl = document.getElementById("weatherCondition");
  var extraEl = document.getElementById("weatherExtra");
  var unitToggle = document.getElementById("unitToggle");
  var forecastSection = document.getElementById("forecast");
  var forecastGrid = document.getElementById("forecastGrid");

  if (!form) return;

  var WEATHER_API = "https://uapis.cn/api/v1/misc/weather";
  var GEOCODE_API = "https://geocoding-api.open-meteo.com/v1/search";

  // Current unit ("c" or "f") and the most recent weather API response,
  // kept so the unit toggle can re-render without refetching.
  var currentUnit = "c";
  var lastData = null;

  var WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // Map a Chinese weather condition to an emoji icon.
  function iconForCondition(weather) {
    if (!weather) return "🌤️";
    var w = weather;
    if (/晴/.test(w)) return "☀️";
    if (/雷/.test(w)) return "⛈️";
    if (/阵雨|雷阵雨/.test(w)) return "⛈️";
    if (/大雨|暴雨|大暴雨|特大暴雨/.test(w)) return "🌧️";
    if (/雨/.test(w)) return "🌦️";
    if (/雪/.test(w)) return "❄️";
    if (/雾|霾/.test(w)) return "🌫️";
    if (/沙|尘/.test(w)) return "🌪️";
    if (/阴/.test(w)) return "☁️";
    if (/多云/.test(w)) return "⛅";
    return "🌤️";
  }

  function celsiusToF(c) { return c * 9 / 5 + 32; }

  function isNum(v) {
    return v !== undefined && v !== null && v !== "" && !isNaN(v);
  }

  function fmtCurrent(c) {
    if (!isNum(c)) return "—";
    var val = currentUnit === "f" ? celsiusToF(c) : c;
    return Math.round(val) + "°" + (currentUnit === "f" ? "F" : "C");
  }

  function fmtForecast(c) {
    if (!isNum(c)) return "—";
    var val = currentUnit === "f" ? celsiusToF(c) : c;
    return Math.round(val) + "°";
  }

  function setStatus(text, kind) {
    statusEl.textContent = text || "";
    statusEl.className = "weather-status" + (kind ? " " + kind : "");
  }

  function hideAll() {
    card.hidden = true;
    forecastSection.hidden = true;
    candidatesSection.hidden = true;
  }

  // ===== Geocoding: find candidate cities by name =====

  // Call Open-Meteo geocoding in both English and Chinese in parallel,
  // then merge results by ID so we have both names for each candidate.
  async function searchCities(query) {
    var base = GEOCODE_API + "?name=" + encodeURIComponent(query) +
      "&count=20&format=json";
    var enUrl = base + "&language=en";
    var zhUrl = base + "&language=zh";

    var enData, zhData;
    try {
      var results = await Promise.all([
        fetch(enUrl).then(function(r) { return r.json(); }),
        fetch(zhUrl).then(function(r) { return r.json(); })
      ]);
      enData = results[0];
      zhData = results[1];
    } catch (e) {
      throw new Error("geocode-failed");
    }

    var zhMap = {};
    (zhData.results || []).forEach(function(r) { zhMap[r.id] = r; });

    var merged = (enData.results || []).map(function(en) {
      var zh = zhMap[en.id] || {};
      return {
        id: en.id,
        name: en.name || "",
        nameZh: zh.name || "",
        admin1: en.admin1 || "",
        country: en.country || "",
        countryCode: en.country_code || "",
        latitude: en.latitude,
        longitude: en.longitude,
        population: en.population || 0,
        featureCode: en.feature_code || ""
      };
    });

    return filterCandidates(merged, query);
  }

  // Keep only exact-name matches that are populated places (PPL*),
  // sorted by population so the most prominent city appears first.
  function filterCandidates(candidates, query) {
    var q = query.trim().toLowerCase();
    return candidates.filter(function(c) {
      var nameMatch = c.name.toLowerCase() === q;
      var isPlace = c.featureCode.indexOf("PPL") === 0;
      return nameMatch && isPlace;
    }).sort(function(a, b) {
      return (b.population || 0) - (a.population || 0);
    });
  }

  // Determine the city name to send to the UAPI weather API.
  // For Chinese cities, the Chinese name disambiguates homonym cities
  // (e.g. 苏州 vs 宿州, both "Suzhou" in English).
  function weatherQueryName(candidate) {
    if (candidate.countryCode === "CN" && candidate.nameZh) {
      return candidate.nameZh;
    }
    return candidate.name;
  }

  // ===== Candidate list rendering =====

  function showCandidates(candidates) {
    candidatesList.innerHTML = "";

    candidates.forEach(function(c) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "candidate-btn";

      var nameEl = document.createElement("div");
      nameEl.className = "candidate-name";
      nameEl.textContent = c.name;
      if (c.countryCode === "CN" && c.nameZh && c.nameZh !== c.name) {
        var cn = document.createElement("span");
        cn.className = "cn-name";
        cn.textContent = "(" + c.nameZh + ")";
        nameEl.appendChild(cn);
      }

      var detailEl = document.createElement("div");
      detailEl.className = "candidate-detail";
      var parts = [];
      if (c.admin1) parts.push(c.admin1);
      if (c.country) parts.push(c.country);
      detailEl.textContent = parts.join(", ");

      btn.appendChild(nameEl);
      btn.appendChild(detailEl);
      btn.addEventListener("click", function() {
        fetchWeatherForCandidate(c);
      });

      candidatesList.appendChild(btn);
    });

    candidatesSection.hidden = false;
  }

  // ===== Weather fetch =====

  function renderCurrent() {
    var data = lastData;
    if (!data) return;

    var city = data.city || data.province || "";
    var province = data.province || "";
    var condition = data.weather || "";
    var temp = data.temperature;
    var windDir = data.wind_direction || "";
    var windPow = data.wind_power || "";
    var humidity = data.humidity;

    iconEl.textContent = iconForCondition(condition);
    cityEl.textContent = city ? city : "Unknown city";
    tempEl.textContent = fmtCurrent(temp);
    condEl.textContent = condition || "—";

    var extras = [];
    if (province && province !== city) extras.push(province);
    if (windDir) extras.push("Wind: " + windDir + (windPow ? " " + windPow : ""));
    if (isNum(humidity)) extras.push("Humidity: " + humidity + "%");
    extraEl.textContent = extras.join("  ·  ");

    card.hidden = false;
  }

  function renderForecast() {
    var data = lastData;
    forecastGrid.innerHTML = "";

    if (!data || !data.forecast || !data.forecast.length) {
      forecastSection.hidden = true;
      return;
    }

    var days = data.forecast.slice(0, 3);
    days.forEach(function (day) {
      var d = day.date ? new Date(day.date + "T00:00:00") : null;
      var dayName = d ? WEEKDAYS[d.getDay()] : (day.week || "—");
      var dateLabel = d ? (MONTHS[d.getMonth()] + " " + d.getDate()) : (day.date || "");
      var cond = day.weather_day || day.weather_night || "";

      var el = document.createElement("div");
      el.className = "forecast-day";

      var nameEl = document.createElement("div");
      nameEl.className = "forecast-dayname";
      nameEl.textContent = dayName;

      var dateEl = document.createElement("div");
      dateEl.className = "forecast-date";
      dateEl.textContent = dateLabel;

      var icEl = document.createElement("div");
      icEl.className = "forecast-icon";
      icEl.textContent = iconForCondition(cond);

      var tempsEl = document.createElement("div");
      tempsEl.className = "forecast-temps";
      var hi = document.createElement("span");
      hi.className = "hi";
      hi.textContent = "H " + fmtForecast(day.temp_max);
      var lo = document.createElement("span");
      lo.className = "lo";
      lo.textContent = "L " + fmtForecast(day.temp_min);
      tempsEl.appendChild(hi);
      tempsEl.appendChild(lo);

      var condEl2 = document.createElement("div");
      condEl2.className = "forecast-cond";
      condEl2.textContent = cond || "—";

      el.appendChild(nameEl);
      el.appendChild(dateEl);
      el.appendChild(icEl);
      el.appendChild(tempsEl);
      el.appendChild(condEl2);

      forecastGrid.appendChild(el);
    });

    forecastSection.hidden = false;
  }

  function showCard(data) {
    lastData = data;
    renderCurrent();
    renderForecast();
  }

  function setLoading() {
    setStatus("Loading...", "loading");
    hideAll();
  }

  function setError(message) {
    setStatus(message, "error");
    hideAll();
    lastData = null;
  }

  // Call UAPI weather API by city name (with forecast).
  async function fetchWeather(cityName) {
    var url = WEATHER_API + "?city=" + encodeURIComponent(cityName) + "&forecast=true";
    var response = await fetch(url);
    var data;
    try {
      data = await response.json();
    } catch (e) {
      throw new Error("parse");
    }

    if (data && data.error === "LOCATION_NOT_FOUND") {
      return { notFound: true };
    }
    if (data && data.error && data.error !== "LOCATION_NOT_FOUND") {
      throw new Error(data.error);
    }
    if (data && data.code === "INVALID_PARAMETER") {
      throw new Error("INVALID_PARAMETER");
    }
    if (!data || (data.temperature === undefined && !data.weather)) {
      return { notFound: true };
    }
    return { data: data };
  }

  // Fetch weather for a specific candidate chosen by the user.
  async function fetchWeatherForCandidate(candidate) {
    var cityName = weatherQueryName(candidate);

    searchBtn.disabled = true;
    setLoading();

    try {
      var result = await fetchWeather(cityName);
      if (result.notFound) {
        setError("Couldn't find that city — check the spelling.");
      } else {
        setStatus("");
        showCard(result.data);
      }
    } catch (err) {
      setError("Couldn't fetch weather right now. Try again in a moment.");
    } finally {
      searchBtn.disabled = false;
    }
  }

  // ===== Main search flow =====

  async function handleSearch() {
    var city = cityInput.value.trim();

    // Empty input — do NOT call any API
    if (!city) {
      setError("Enter a city first.");
      cityInput.focus();
      return;
    }

    searchBtn.disabled = true;
    setLoading();

    try {
      var candidates = await searchCities(city);

      if (candidates.length === 0) {
        setError("Couldn't find that city — check the spelling.");
      } else if (candidates.length === 1) {
        // Exactly one match — fetch weather directly
        setStatus("");
        await fetchWeatherForCandidate(candidates[0]);
      } else {
        // Multiple matches — let the user choose
        setStatus("");
        hideAll();
        showCandidates(candidates);
      }
    } catch (err) {
      setError("Couldn't search for cities right now. Try again in a moment.");
    } finally {
      searchBtn.disabled = false;
    }
  }

  // ===== Unit toggle =====

  function setUnit(unit) {
    if (unit !== "c" && unit !== "f") return;
    if (unit === currentUnit) return;
    currentUnit = unit;

    if (unitToggle) {
      unitToggle.querySelectorAll(".unit-btn").forEach(function (btn) {
        var active = btn.getAttribute("data-unit") === unit;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    if (lastData) {
      renderCurrent();
      renderForecast();
    }
  }

  // ===== Event listeners =====

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    handleSearch();
  });

  if (unitToggle) {
    unitToggle.addEventListener("click", function (e) {
      var btn = e.target.closest(".unit-btn");
      if (!btn) return;
      setUnit(btn.getAttribute("data-unit"));
    });
  }
})();
