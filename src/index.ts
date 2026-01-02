import * as core from '@actions/core';
import {
  PredictrClient,
  MBAConfig,
  TableFilter,
} from './predictr';

function parseJsonInput(input: string | undefined, name: string): unknown {
  if (!input || input.trim() === '') {
    return undefined;
  }

  try {
    return JSON.parse(input);
  } catch (error) {
    throw new Error(`Invalid JSON for ${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function parseFloatInput(input: string, name: string, defaultValue?: number): number {
  if (!input || input.trim() === '') {
    if (defaultValue !== undefined) {
      return defaultValue;
    }
    throw new Error(`${name} is required`);
  }

  const value = parseFloat(input);
  if (isNaN(value)) {
    throw new Error(`Invalid number for ${name}: "${input}"`);
  }

  return value;
}

function parseBooleanInput(input: string): boolean {
  return input.toLowerCase() === 'true';
}

async function run(): Promise<void> {
  try {
    // Get required inputs
    const apiKey = core.getInput('api-key', { required: true });
    const organisation = core.getInput('organisation', { required: true });
    const apiEndpoint = core.getInput('api-endpoint') || 'api.predictr.io';
    const analysisName = core.getInput('analysis-name', { required: true });
    const connectionId = core.getInput('connection-id', { required: true });
    const tableName = core.getInput('table-name', { required: true });
    const basketIdentifierColumn = core.getInput('basket-identifier-column', { required: true });
    const itemIdentifierColumn = core.getInput('item-identifier-column', { required: true });
    const frequencyThreshold = parseFloatInput(core.getInput('frequency-threshold'), 'frequency-threshold', 0.01);

    // Get optional parameters
    const schemaName = core.getInput('schema-name') || undefined;
    const tableFilterInput = core.getInput('table-filter') || undefined;

    // Get behavior parameters
    const failIfExists = parseBooleanInput(core.getInput('fail-if-exists') || 'false');
    const fitModel = parseBooleanInput(core.getInput('fit-model') || 'true');
    const modelBuildInfra = core.getInput('model-build-infra') || 'm';

    // Validate frequency threshold
    if (frequencyThreshold < 0 || frequencyThreshold > 1) {
      throw new Error(`Invalid frequency-threshold: "${frequencyThreshold}". Must be between 0.0 and 1.0`);
    }

    // Validate model build infra
    if (!['s', 'm', 'l', 'xl', 'xxl'].includes(modelBuildInfra)) {
      throw new Error(`Invalid model-build-infra: "${modelBuildInfra}". Must be one of: s, m, l, xl, xxl`);
    }

    // Parse JSON inputs
    const tableFilter = parseJsonInput(tableFilterInput, 'table-filter') as TableFilter[] | undefined;

    core.info('='.repeat(60));
    core.info('Predictr Market Basket Analysis');
    core.info('='.repeat(60));
    core.info(`Analysis Name: ${analysisName}`);
    core.info(`Organisation: ${organisation}`);
    core.info(`API Endpoint: ${apiEndpoint}`);
    core.info(`Table: ${schemaName ? `${schemaName}.` : ''}${tableName}`);
    core.info(`Basket Column: ${basketIdentifierColumn}`);
    core.info(`Item Column: ${itemIdentifierColumn}`);
    core.info(`Frequency Threshold: ${frequencyThreshold}`);
    core.info('');

    // Create Predictr client
    const client = new PredictrClient(apiEndpoint, organisation, apiKey);

    // Check if analysis already exists
    core.info('Checking for existing analysis...');
    const existingAnalyses = await client.getAllAnalyses();
    const existingAnalysisId = existingAnalyses.get(analysisName);

    let analysisId: string;
    let analysisExists = false;
    let modelId: string | undefined;
    let ruleCount: number | undefined;

    if (existingAnalysisId) {
      analysisExists = true;
      analysisId = existingAnalysisId;

      core.info(`Analysis "${analysisName}" already exists (ID: ${analysisId})`);

      if (failIfExists) {
        throw new Error(`Analysis "${analysisName}" already exists and fail-if-exists is true`);
      }

      core.info('Proceeding with existing analysis...');
    } else {
      // Create new analysis
      core.info(`Creating new analysis "${analysisName}"...`);

      const mbaConfig: MBAConfig = {
        name: analysisName,
        connection_id: connectionId,
        table_name: tableName,
        basket_identifier_column: basketIdentifierColumn,
        item_identifier_column: itemIdentifierColumn,
        frequency_threshold: frequencyThreshold,
        schema_name: schemaName,
        table_filter: tableFilter,
      };

      const analysis = await client.createAnalysis(mbaConfig, modelBuildInfra);
      analysisId = analysis.analysis_id;

      core.info(`Analysis created successfully (ID: ${analysisId})`);
    }

    // Fit model if requested
    if (fitModel) {
      core.info('');
      core.info('Fitting model for analysis...');

      const modelResult = await client.fitModel(analysisId, modelBuildInfra);
      modelId = modelResult.model_id || modelResult.new_model_id;

      if (modelId) {
        core.info(`Model fitted successfully (ID: ${modelId})`);

        // Get updated analysis to retrieve rule count
        core.info('Retrieving analysis details...');
        const updatedAnalysis = await client.getAnalysis(analysisId);
        ruleCount = updatedAnalysis.rule_count;

        if (ruleCount !== undefined && ruleCount >= 0) {
          core.info(`Discovered ${ruleCount} association rules`);
        }
      }
    }

    // Set outputs
    core.setOutput('analysis-id', analysisId);
    core.setOutput('analysis-exists', analysisExists.toString());

    if (modelId) {
      core.setOutput('model-id', modelId);
    }

    if (ruleCount !== undefined) {
      core.setOutput('rule-count', ruleCount.toString());
    }

    // Summary
    core.info('');
    core.info('='.repeat(60));
    core.info('Summary');
    core.info('='.repeat(60));
    core.info(`Analysis ID: ${analysisId}`);
    core.info(`Analysis Exists: ${analysisExists}`);
    if (modelId) {
      core.info(`Model ID: ${modelId}`);
    }
    if (ruleCount !== undefined) {
      core.info(`Rule Count: ${ruleCount}`);
    }
    core.info('='.repeat(60));
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    core.setFailed(errorMessage);
  }
}

run();
