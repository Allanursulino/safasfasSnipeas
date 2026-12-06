// Vercel, GET /api/capa?id=PLACE_ID
async function getJSON(url, signal) {
  const response = await fetch(url, { signal, redirect: "error" });
  if (!response.ok) throw new Error("Roblox respondeu com " + response.status);
  return response.json();
}

module.exports = async function capa(request, response) {
  response.setHeader("Cache-Control", "no-store");
  if (!["GET", "HEAD"].includes(request.method)) {
    response.setHeader("Allow", "GET, HEAD");
    return response.writeHead(405).end();
  }
  const id = new URL(request.url, "https://localhost").searchParams.get("id");
  if (!/^[1-9]\d{0,15}$/.test(id)) return response.writeHead(400).end();

  try {
    const signal = AbortSignal.timeout(7500);
    const location = await getJSON("https://apis.roblox.com/universes/v1/places/" + id + "/universe", signal);
    if (!Number.isSafeInteger(location.universeId) || location.universeId <= 0) {
      return response.writeHead(404).end();
    }
    const query = new URLSearchParams({
      universeIds: String(location.universeId),
      countPerUniverse: "1",
      defaults: "true",
      size: "768x432",
      format: "Png",
      isCircular: "false"
    });
    const result = await getJSON("https://thumbnails.roblox.com/v1/games/multiget/thumbnails?" + query, signal);
    const thumbnail = result.data?.[0]?.thumbnails?.[0];
    if (thumbnail?.state !== "Completed" || !thumbnail.imageUrl) {
      return response.writeHead(404).end();
    }

    const image = new URL(thumbnail.imageUrl);
    if (image.protocol !== "https:" || !image.hostname.endsWith(".rbxcdn.com") || image.username || image.password || image.port) {
      return response.writeHead(502).end();
    }
    response.setHeader("Cache-Control", "public, max-age=1800, s-maxage=21600, stale-while-revalidate=86400");
    return response.writeHead(302, { Location: image.href }).end();
  } catch (error) {
    return response.writeHead(error.name === "TimeoutError" ? 504 : 502).end();
  }
};
