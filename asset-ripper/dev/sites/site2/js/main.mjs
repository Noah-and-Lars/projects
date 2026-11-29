import { v } from "./mod.mjs"; window.modOk = v; fetch(new URL("../assets/data.json", import.meta.url)).then(r => r.json()).then(j => window.metaOk = j.msg);
