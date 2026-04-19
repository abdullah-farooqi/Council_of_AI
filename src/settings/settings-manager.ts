import * as vscode from 'vscode';

export class SettingsManager {
  private static instance: SettingsManager;
  private secrets: vscode.SecretStorage;

  private constructor(context: vscode.ExtensionContext) {
    this.secrets = context.secrets;
  }

  /**
   * Must be called exactly once during extension activate()
   */
  public static initialize(context: vscode.ExtensionContext) {
    if (!SettingsManager.instance) {
      SettingsManager.instance = new SettingsManager(context);
    }
  }

  public static getInstance(): SettingsManager {
    if (!SettingsManager.instance) {
      throw new Error("SettingsManager not initialized. Call initialize() during activate().");
    }
    return SettingsManager.instance;
  }

  async getApiKey(provider: string): Promise<string | undefined> {
    return await this.secrets.get(`council.${provider}.apiKey`);
  }

  async setApiKey(provider: string, key: string): Promise<void> {
    await this.secrets.store(`council.${provider}.apiKey`, key);
  }
}
