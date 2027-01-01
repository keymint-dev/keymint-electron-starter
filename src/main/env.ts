// Loads .env from the app's own folder. dotenv's default is the working
// directory, which for a packaged app is wherever it was started from.
import { config } from 'dotenv';
import { app } from 'electron';
import * as path from 'path';

config({ path: path.join(app.getAppPath(), '.env') });
