import { z } from "zod";

// The setting must precede construction of every object schema. This also
// suppresses Zod's feature probe for dynamic code in browsers and Workers.
z.config({ jitless: true });

export { z };
