// biome-ignore lint/correctness/noUnusedVariables: CloudFront invokes handler for each request.
function handler(event) {
  const request = event.request;
  if (request.uri.startsWith("/api/")) {
    request.uri = request.uri.slice(4);
  }
  return request;
}
