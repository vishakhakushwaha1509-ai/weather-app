// Open-Meteo needs no API key, so this works as soon as you open index.html.
const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";

const form = document.getElementById("search-form");
const input = document.getElementById("city-input");
const statusEl = document.getElementById("status");
const weatherEl = document.getElementById("weather");
const unitBtn = document.getElementById("unit-toggle");

let unit = "celsius";   // "celsius" or "fahrenheit"
let lastPlace = null;   // remembered so the unit toggle can refetch

// Weather code -> label, emoji, theme (codes from the Open-Meteo docs)
function describe(code, isDay = 1) {
  if (code === 0) return isDay ? { text: "Clear sky", icon: "☀️", theme: "clear" } : { text: "Clear night", icon: "🌙", theme: "night" };
  if (code <= 2) return { text: "Partly cloudy", icon: isDay ? "⛅" : "☁️", theme: isDay ? "clear" : "night" };
  if (code === 3) return { text: "Overcast", icon: "☁️", theme: "cloudy" };
  if (code <= 48) return { text: "Foggy", icon: "🌫️", theme: "fog" };
  if (code <= 57) return { text: "Drizzle", icon: "🌦️", theme: "rain" };
  if (code <= 67) return { text: "Rain", icon: "🌧️", theme: "rain" };
  if (code <= 77) return { text: "Snow", icon: "❄️", theme: "snow" };
  if (code <= 82) return { text: "Rain showers", icon: "🌧️", theme: "rain" };
  if (code <= 86) return { text: "Snow showers", icon: "🌨️", theme: "snow" };
  return { text: "Thunderstorm", icon: "⛈️", theme: "storm" };
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("error", isError);
}

async function findCity(name) {
  const res = await fetch(`${GEO_URL}?name=${encodeURIComponent(name)}&count=1`);
  if (!res.ok) throw new Error("Could not reach the location service.");
  const data = await res.json();
  if (!data.results || data.results.length === 0) {
    throw new Error(`No city found for "${name}". Check the spelling and try again.`);
  }
  const c = data.results[0];
  return { name: c.name, region: c.admin1 || "", country: c.country || "", lat: c.latitude, lon: c.longitude };
}

async function getWeather(place) {
  const params = new URLSearchParams({
    latitude: place.lat,
    longitude: place.lon,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    temperature_unit: unit,
    timezone: "auto",
    forecast_days: 5,
  });
  const res = await fetch(`${WEATHER_URL}?${params}`);
  if (!res.ok) throw new Error("Could not load the weather. Try again in a moment.");
  return res.json();
}

function render(place, data) {
  const cur = data.current;
  const info = describe(cur.weather_code, cur.is_day);
  const deg = unit === "celsius" ? "°C" : "°F";

  document.body.dataset.theme = info.theme;
  document.getElementById("city-name").textContent =
    [place.name, place.region, place.country].filter(Boolean).join(", ");
  document.getElementById("local-time").textContent =
    "Updated " + new Date(cur.time).toLocaleString("en-IN", { weekday: "long", hour: "numeric", minute: "2-digit" });
  document.getElementById("icon").textContent = info.icon;
  document.getElementById("temp").textContent = Math.round(cur.temperature_2m) + "°";
  unitBtn.textContent = deg;
  document.getElementById("condition").textContent = info.text;
  document.getElementById("humidity").textContent = cur.relative_humidity_2m + "%";
  document.getElementById("feels").textContent = Math.round(cur.apparent_temperature) + "°";
  document.getElementById("wind").textContent = Math.round(cur.wind_speed_10m) + " km/h";

  const list = document.getElementById("forecast");
  list.innerHTML = "";
  data.daily.time.forEach((day, i) => {
    const d = describe(data.daily.weather_code[i]);
    const label = i === 0 ? "Today" : new Date(day).toLocaleDateString("en-IN", { weekday: "short" });
    const li = document.createElement("li");
    li.innerHTML = `
      <p class="day">${label}</p>
      <p class="f-icon" title="${d.text}">${d.icon}</p>
      <p class="range">${Math.round(data.daily.temperature_2m_max[i])}° <span>${Math.round(data.daily.temperature_2m_min[i])}°</span></p>`;
    list.appendChild(li);
  });

  weatherEl.hidden = false;
  setStatus("");
}

async function search(name) {
  setStatus("Loading weather...");
  try {
    lastPlace = await findCity(name);
    render(lastPlace, await getWeather(lastPlace));
  } catch (err) {
    weatherEl.hidden = true;
    setStatus(err.message || "Something went wrong. Check your internet connection.", true);
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = input.value.trim();
  if (name) search(name);
});

unitBtn.addEventListener("click", async () => {
  if (!lastPlace) return;
  unit = unit === "celsius" ? "fahrenheit" : "celsius";
  try {
    render(lastPlace, await getWeather(lastPlace));
  } catch (err) {
    setStatus(err.message, true);
  }
});

// Show a default city on first load
search("Meerut");
