import {
  startAuthentication,
  startRegistration,
  browserSupportsWebAuthn,
  type AuthenticationResponseJSON,
} from '@simplewebauthn/browser';
import { api } from './api.js';

export interface BiometricResult {
  success: boolean;
  error?: string;
  token?: string;
  user?: any;
  require2FA?: boolean;
  userId?: string;
  email?: string;
  destinationMasked?: string;
  response?: AuthenticationResponseJSON;
}

const friendly = (err: any): string => {
  if (err?.name === 'NotAllowedError') return 'The biometric prompt was cancelled or timed out.';
  if (err?.name === 'InvalidStateError') return 'This device is already registered for your account.';
  return err?.message || 'Biometric verification failed.';
};

export class WebAuthnService {
  public static isSupported(): boolean {
    return typeof window !== 'undefined' && browserSupportsWebAuthn();
  }

  /** Registers this device for the signed-in customer (fingerprint, face, or device PIN). */
  public static async register(deviceName?: string): Promise<BiometricResult> {
    if (!this.isSupported()) return { success: false, error: 'This browser does not support biometric sign-in.' };
    const options = await api.biometricRegisterOptions();
    if (options.error) return { success: false, error: options.error };
    try {
      const response = await startRegistration({ optionsJSON: options as any });
      const verified = await api.biometricRegisterVerify(response, deviceName);
      return verified.error ? { success: false, error: verified.error } : { success: true };
    } catch (err) {
      return { success: false, error: friendly(err) };
    }
  }

  /** Signs in with a registered device. Returns the session from the server. */
  public static async login(email: string): Promise<BiometricResult> {
    if (!this.isSupported()) return { success: false, error: 'This browser does not support biometric sign-in.' };
    if (!email.trim()) return { success: false, error: 'Enter your email address first.' };
    const options = await api.biometricLoginOptions(email.trim());
    if (options.error) return { success: false, error: options.error };
    try {
      const response = await startAuthentication({ optionsJSON: options as any });
      const session = await api.biometricLoginVerify(email.trim(), response);
      if (session.error) return { success: false, error: session.error };
      if (session.require2FA) {
        return {
          success: true,
          require2FA: true,
          userId: session.userId,
          email: session.email,
          destinationMasked: session.destinationMasked,
        };
      }
      return { success: true, user: session.user };
    } catch (err) {
      return { success: false, error: friendly(err) };
    }
  }

  /** Prompts for a registered passkey before revealing a sensitive card detail. */
  public static async authenticateStepUp(): Promise<{ success: boolean; error?: string; response?: AuthenticationResponseJSON }> {
    if (!this.isSupported()) {
      return { success: false, error: 'This browser does not support passkey verification.' };
    }
    const options = await api.biometricStepUpOptions();
    if (options.error) return { success: false, error: options.error };
    try {
      const response = await startAuthentication({ optionsJSON: options as any });
      return { success: true, response };
    } catch (err) {
      return { success: false, error: friendly(err) };
    }
  }
}
