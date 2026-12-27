/* eslint-env node */
/* eslint-disable @typescript-eslint/no-var-requires */

// serves the built site for the tests: the repo as built locally, or SITE_DIR (e.g. dist, to test exactly what is deployed)
const path = require("path");
const express = require("express");

const app = express();
app.use(express.static(path.resolve(process.env.SITE_DIR || path.join(__dirname, ".."))));
app.listen(Number(process.env.PORT), "127.0.0.1");
