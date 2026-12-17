module.exports = async function handler(request, response) {
  response.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return response.status(405).json({ error: "method_not_allowed" });
  }

  const token = process.env.VERCEL_ACCESS_TOKEN;
  const projectId = process.env.VERCEL_ANALYTICS_PROJECT_ID;
  const teamId = process.env.VERCEL_TEAM_ID;

  if (!token || !projectId) {
    console.error("Vercel Analytics view count is missing its server configuration.");
    return response.status(503).json({ error: "views_not_configured" });
  }

  const analyticsUrl = new URL("https://api.vercel.com/v1/query/web-analytics/visits/count");
  analyticsUrl.searchParams.set("projectId", projectId);
  if (teamId) analyticsUrl.searchParams.set("teamId", teamId);

  try {
    const analyticsResponse = await fetch(analyticsUrl, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!analyticsResponse.ok) {
      console.error(`Vercel Analytics returned ${analyticsResponse.status} for the view count.`);
      return response.status(502).json({ error: "analytics_unavailable" });
    }

    const data = await analyticsResponse.json();
    const pageviews = data?.data?.pageviews;
    if (!Number.isSafeInteger(pageviews) || pageviews < 0) {
      console.error("Vercel Analytics returned an invalid page-view total.");
      return response.status(502).json({ error: "invalid_analytics_response" });
    }

    return response.status(200).json({ pageviews });
  } catch (error) {
    console.error("Could not retrieve Vercel Analytics page views.", error);
    return response.status(502).json({ error: "analytics_unavailable" });
  }
};
