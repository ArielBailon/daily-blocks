// Loads .env.local before anything reads process.env: usage-upload.ts imports
// this first, so NEXT_PUBLIC_AW_URL is set when the ActivityWatch config is
// evaluated. Variables already in the environment win.
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
