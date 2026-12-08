# CLI prototype

Requires Node 22, npm install and npx playwright install chromium.
Start the fixture in a separate terminal with npx vite --host 127.0.0.1.

    npm run ui-pact -- validate contracts
    npm run ui-pact -- verify contracts --url http://127.0.0.1:5173
    npm run ui-pact -- compare contracts --baseline http://127.0.0.1:5173 --candidate http://127.0.0.1:5173 --json

Directory mode selects immediate *.v2.json files. Explicit files must be v2.
Compare uses baseline and candidate fixture modes respectively. Provider URLs must implement the prototype fixture protocol; arbitrary websites are not supported.
Reports currently use JSON in both modes. Exit 0 means success, 1 means failed verification or regression, 2 means invalid input, infrastructure error or inconclusive comparison. Inconclusive results take precedence over regressions in the exit code.
This is a repository-local CLI, not an npm distribution.
