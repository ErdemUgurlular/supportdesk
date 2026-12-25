import { migrate, withDatabase } from "./database.mjs";
const count = await withDatabase("development", migrate);
console.log("Applied migrations:", count);
