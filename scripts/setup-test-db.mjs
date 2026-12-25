import { migrate, withDatabase } from "./database.mjs";
const count = await withDatabase("test", migrate);
console.log("supportdesk_test ready. Applied migrations:", count);
