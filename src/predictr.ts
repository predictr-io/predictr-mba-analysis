import axios, { AxiosInstance } from 'axios';
import * as core from '@actions/core';

export interface TableFilter {
  feature: string;
  operator: string;
  value: string;
}

export interface MBAConfig {
  name: string;
  connection_id: string;
  table_name: string;
  basket_identifier_column: string;
  item_identifier_column: string;
  frequency_threshold: number;
  schema_name?: string;
  table_filter?: TableFilter[];
}

export interface AnalysisResult {
  analysis_id: string;
  name: string;
  rule_count?: number;
  [key: string]: unknown;
}

export interface ModelResult {
  model_id: string;
  new_model_id?: string;
  [key: string]: unknown;
}

export class PredictrClient {
  private client: AxiosInstance;
  private apiUrl: string;

  constructor(apiEndpoint: string, organisation: string, apiKey: string) {
    // Build full API URL from endpoint and organisation
    this.apiUrl = `https://${apiEndpoint}/${organisation}`;

    this.client = axios.create({
      headers: {
        'x-api-key': apiKey,
      },
    });

    // Add response interceptor to handle errors
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response) {
          const message = `API request failed: ${error.response.status} ${error.response.statusText}`;
          core.error(message);
          if (error.response.data) {
            core.error(`Response data: ${JSON.stringify(error.response.data)}`);
          }
          throw new Error(message);
        }
        throw error;
      }
    );
  }

  async getAllAnalyses(): Promise<Map<string, string>> {
    const allAnalyses = new Map<string, string>();
    let pageToken: string | null = null;

    do {
      const params: Record<string, string> = pageToken ? { 'x-page-token': pageToken } : {};
      const response = await this.client.get<AnalysisResult[]>(
        `${this.apiUrl}/analysis/mba`,
        { params }
      );

      for (const item of response.data) {
        allAnalyses.set(item.name, item.analysis_id);
      }

      pageToken = response.headers['x-next-page'] || null;
    } while (pageToken);

    return allAnalyses;
  }

  async createAnalysis(
    config: MBAConfig,
    buildInfra: string
  ): Promise<AnalysisResult> {
    core.info(`Creating MBA analysis: ${config.name}`);

    const params = {
      build_infra: buildInfra,
    };

    const response = await this.client.post<AnalysisResult>(
      `${this.apiUrl}/analysis/mba`,
      config,
      { params }
    );

    core.info(`Analysis created with ID: ${response.data.analysis_id}`);
    return response.data;
  }

  async fitModel(analysisId: string, buildInfra: string): Promise<ModelResult> {
    core.info(`Fitting model for analysis: ${analysisId}`);

    const params = {
      build_infra: buildInfra,
    };

    const response = await this.client.post<ModelResult>(
      `${this.apiUrl}/analysis/mba/${analysisId}/fit`,
      {},
      { params }
    );

    const modelId = response.data.model_id || response.data.new_model_id;
    if (modelId) {
      core.info(`Model fitted with ID: ${modelId}`);
    }

    return response.data;
  }

  async getAnalysis(analysisId: string): Promise<AnalysisResult> {
    const response = await this.client.get<AnalysisResult>(
      `${this.apiUrl}/analysis/mba/${analysisId}`
    );

    return response.data;
  }
}
