import "server-only";
import { db } from "./index";
import { makeRepo } from "./repo-core";

/** The data-access layer used by server actions (Neon). */
export const repo = makeRepo(db);
