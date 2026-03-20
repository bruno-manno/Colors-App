import type { CapturedPhoto } from './cameraService';
import type { ColorSample } from '../types/color';

export type PhotoTarget = 'A' | 'B';

export interface ColorSession {
  imageA?: CapturedPhoto;
  colorA?: ColorSample;
  imageB?: CapturedPhoto;
  colorB?: ColorSample;
}

class SessionService {
  private session: ColorSession = {};

  reset() {
    this.session = {};
  }

  setImage(target: PhotoTarget, image: CapturedPhoto) {
    if (target === 'A') this.session.imageA = image;
    else this.session.imageB = image;
  }

  setColor(target: PhotoTarget, color: ColorSample) {
    if (target === 'A') this.session.colorA = color;
    else this.session.colorB = color;
  }

  getSession(): ColorSession {
    return this.session;
  }

  getColor(target: PhotoTarget): ColorSample | undefined {
    return target === 'A' ? this.session.colorA : this.session.colorB;
  }

  isReadyForComparison(): boolean {
    return Boolean(this.session.colorA && this.session.colorB);
  }
}

export const sessionService = new SessionService();

