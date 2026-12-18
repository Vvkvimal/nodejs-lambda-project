# Node.js Lambda Project

An AWS Lambda backend written in TypeScript targeting the `nodejs22.x` runtime using ES modules, zero external runtime dependencies, and a full AWS CI/CD pipeline (`GitHub → CodePipeline → CodeBuild → Tests → SAM → CloudFormation → Lambda`).

## Structure

- `src/handler.ts` — TypeScript Lambda `handler` function
- `tests/handler.test.ts` — Unit tests using `node:test`
- `scripts/invoke-local.ts` — Local invocation script
- `tsconfig.json` — TypeScript compiler configuration (outputs to `dist/`)
- `events/sample-event.json` — Sample HTTP API v2 event payload
- `template.yaml` — AWS SAM template defining the Lambda function & HTTP API
- `buildspec.yml` — AWS CodeBuild specification (`npm test` → `sam build` → `sam package`)
- `pipeline.yaml` — CloudFormation template to provision the S3 artifact bucket, CodeBuild project, IAM roles, and CodePipeline

## Local Commands

Build TypeScript (`dist/`):

```bash
npm run build
```

Run unit tests (builds TypeScript and runs `node --test`):

```bash
npm test
```

Invoke the handler locally with the sample event:

```bash
npm run invoke
```

## CI/CD Setup in AWS Console (No Local Tools Required)

1. **Push this repository to GitHub.**
2. **Create a GitHub Connection in AWS Console:**
   - Open **Developer Tools** (or **CodePipeline**) → **Settings** → **Connections** → **Create connection**.
   - Choose **GitHub**, authorize your GitHub account/repo, and copy the **Connection ARN**.
3. **Deploy the CI/CD Pipeline via CloudFormation:**
   - Open **CloudFormation** → **Create stack** → **With new resources (standard)**.
   - Choose **Upload a template file** and upload `pipeline.yaml`.
   - Enter a stack name and parameters for each environment:
     - **Dev pipeline stack (`nodejs-lambda-cicd-dev`):**
       - `GitHubConnectionArn`: the Connection ARN from step 2
       - `GitHubRepo`: `Vvkvimal/nodejs-lambda-project`
       - `GitHubBranch`: `dev`
       - `Environment`: `dev`
       - `StackName`: `nodejs-lambda-dev`
     - **Prod pipeline stack (`nodejs-lambda-cicd-prod`):**
       - `GitHubConnectionArn`: the Connection ARN from step 2
       - `GitHubRepo`: `Vvkvimal/nodejs-lambda-project`
       - `GitHubBranch`: `main`
       - `Environment`: `prod`
       - `StackName`: `nodejs-lambda-prod`
   - Acknowledge IAM capabilities (**I acknowledge that AWS CloudFormation might create IAM resources**) and click **Submit**.
4. **Automatic Deployments:**
   - Once `pipeline.yaml` finishes creating, CodePipeline automatically triggers:
     **GitHub → CodeBuild (`npm test` → `sam build` → `sam package`) → CloudFormation (`packaged-template.yaml`) → Lambda**.
   - Find your live API endpoint URL in **CloudFormation** → `nodejs-lambda-backend` → **Outputs** (`HelloApiUrl`).
