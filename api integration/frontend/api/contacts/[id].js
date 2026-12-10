import { Contact, connectDB } from "../../src/server/contactDb.js";
import { isAuthenticated } from "../../src/server/auth.js";
import { createContactHandlers } from "../../src/server/contactHandlers.js";

export default createContactHandlers({ Contact, connectDB, isAuthenticated }).byId;
