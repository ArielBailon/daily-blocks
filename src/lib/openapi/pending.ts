// Endpoints not yet in the OpenAPI document. Feature 50d empties this list;
// a new endpoint goes in the document, not here.
export const PENDING: string[] = [
  "GET /api/appearance",
  "PUT /api/appearance",
  "GET /api/notifications/settings",
  "PUT /api/notifications/settings",
  "POST /api/push/deliver",
  "POST /api/push/subscribe",
  "DELETE /api/push/subscribe",
  "POST /api/push/test-scheduled",
  "POST /api/push/test",
  "PUT /api/usage/days/[date]/[device]",
  "GET /api/usage/days/[date]",
  "GET /api/usage/rules",
  "PUT /api/usage/rules",
];
