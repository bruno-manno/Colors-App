import type { CapturedPhoto } from './cameraService';

export interface ColorSession {
  capturedPhoto?: CapturedPhoto;
}

class SessionService {
  private session: ColorSession = {};

  reset() {
    this.session = {};
  }

  setCapturedPhoto(photo: CapturedPhoto) {
    this.session.capturedPhoto = photo;
  }

  getSession(): ColorSession {
    return this.session;
  }
}

export const sessionService = new SessionService();
