// Fail closed while price history is paused. Re-enabling requires an explicit
// "false" setting on both the gateway and collector, plus restoring the cron.
export const marketHistoryPaused = env => env?.MARKET_HISTORY_PAUSED !== "false";
export const pausedHistory = () => ({
  paused:true,
  message:"Price history and trend charts are paused. Current orders and recent trades are still available.",
  items:[],series:{},points:[]
});
