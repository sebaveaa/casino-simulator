// biome-ignore lint/correctness/noUnusedVariables: CloudFront invokes handler for each request.
function handler(event) {
  const request = event.request;
  if (request.uri === "/health" || request.uri.startsWith("/api/")) {
    return { statusCode: 503, statusDescription: "Environment offline" };
  }

  const basename = request.uri.split("/").pop();
  if (!basename.includes(".")) {
    request.uri = "/index.html";
  }
  return request;
}
