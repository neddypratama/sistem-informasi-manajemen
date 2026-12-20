import { describe, expect, it, beforeEach } from 'vitest';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(() => {
    appController = new AppController(new AppService());
  });

  describe('health', () => {
    it('should return ok status payload', () => {
      const health = appController.getHealth();
      expect(health.status).toBe('ok');
      expect(health.service).toBe('Bima Pratama ERP 2.0 API');
      expect(typeof health.uptimeSeconds).toBe('number');
    });
  });
});
