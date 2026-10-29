// Wrapper server untuk logika rekomendasi (implementasi murni di lib/recommendations).
// API route /api/recommendations memanggil ini setelah requireAuth + filter school_id.
export { computeRecommendations } from "../recommendations";
export type { Recommendation } from "../recommendations";
