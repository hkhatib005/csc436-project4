// Only local development opens a persistent listener. Vercel imports app.ts.
import app from '../app.js';
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
