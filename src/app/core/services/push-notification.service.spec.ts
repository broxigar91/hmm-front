import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SwPush } from '@angular/service-worker';
import { BehaviorSubject, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PushNotificationService } from './push-notification.service';

interface FakePushSubscription {
  endpoint: string;
  toJSON: () => { endpoint: string; keys: { p256dh: string; auth: string } };
}

describe('PushNotificationService', () => {
  let httpMock: HttpTestingController;
  let router: Router;
  let originalNotification: PropertyDescriptor | undefined;
  let originalServiceWorker: PropertyDescriptor | undefined;

  const mockSubscription: FakePushSubscription = {
    endpoint: 'https://push.example.com/sub/123',
    toJSON: () => ({
      endpoint: 'https://push.example.com/sub/123',
      keys: {
        p256dh: 'p256dh-key-abc',
        auth: 'auth-key-xyz',
      },
    }),
  };

  function createSwPushMock(isEnabled: boolean) {
    const subscription$ = new BehaviorSubject<PushSubscription | null>(null);
    const messages$ = new Subject<object>();
    const notificationClicks$ = new Subject<{
      action: string;
      notification: NotificationOptions & { title: string };
    }>();

    return {
      isEnabled,
      subscription: subscription$.asObservable(),
      messages: messages$.asObservable(),
      notificationClicks: notificationClicks$.asObservable(),
      requestSubscription: vi.fn().mockResolvedValue(mockSubscription as unknown as PushSubscription),
      unsubscribe: vi.fn().mockResolvedValue(undefined),
      __subjects: { subscription$, messages$, notificationClicks$ },
    };
  }

  function mockBrowserApis(permission: NotificationPermission = 'default') {
    Object.defineProperty(globalThis.window, 'Notification', {
      configurable: true,
      writable: true,
      value: { permission },
    });
    Object.defineProperty(globalThis.navigator, 'serviceWorker', {
      configurable: true,
      writable: true,
      value: {},
    });
  }

  beforeEach(() => {
    originalNotification = Object.getOwnPropertyDescriptor(globalThis.window, 'Notification');
    originalServiceWorker = Object.getOwnPropertyDescriptor(globalThis.navigator, 'serviceWorker');
  });

  afterEach(() => {
    httpMock?.verify();
    if (originalNotification) {
      Object.defineProperty(globalThis.window, 'Notification', originalNotification);
    } else {
      delete (globalThis.window as { Notification?: unknown }).Notification;
    }
    if (originalServiceWorker) {
      Object.defineProperty(globalThis.navigator, 'serviceWorker', originalServiceWorker);
    } else {
      delete (globalThis.navigator as { serviceWorker?: unknown }).serviceWorker;
    }
  });

  it('reports unsupported status when SwPush is disabled', () => {
    const swPushMock = createSwPushMock(false);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SwPush, useValue: swPushMock },
      ],
    });

    const service = TestBed.inject(PushNotificationService);
    httpMock = TestBed.inject(HttpTestingController);

    expect(service.isSupported()).toBe(false);
    expect(service.status()).toBe('unsupported');
  });

  it('subscribes by fetching public key, requesting SwPush subscription and posting to API', async () => {
    mockBrowserApis('granted');
    const swPushMock = createSwPushMock(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SwPush, useValue: swPushMock },
      ],
    });

    const service = TestBed.inject(PushNotificationService);
    httpMock = TestBed.inject(HttpTestingController);

    expect(service.isSupported()).toBe(true);
    expect(service.status()).toBe('granted');

    const subscribePromise = service.subscribe();

    const keyReq = httpMock.expectOne(`${environment.apiUrl}/push/public-key`);
    expect(keyReq.request.method).toBe('GET');
    keyReq.flush({ publicKey: 'VAPID_PUBLIC_KEY_123' });

    await vi.waitFor(() => {
      expect(swPushMock.requestSubscription).toHaveBeenCalledWith({
        serverPublicKey: 'VAPID_PUBLIC_KEY_123',
      });
    });

    const subReq = await vi.waitFor(() => httpMock.expectOne(`${environment.apiUrl}/push/subscribe`));
    expect(subReq.request.method).toBe('POST');
    expect(subReq.request.body).toMatchObject({
      endpoint: 'https://push.example.com/sub/123',
      p256dh: 'p256dh-key-abc',
      auth: 'auth-key-xyz',
    });
    expect(typeof subReq.request.body.deviceLabel).toBe('string');
    subReq.flush({});

    const result = await subscribePromise;
    expect(result).toBe(true);
    expect(service.status()).toBe('subscribed');
    expect(service.error()).toBeNull();
  });

  it('unsubscribes by calling DELETE /api/push/unsubscribe and SwPush.unsubscribe', async () => {
    mockBrowserApis('granted');
    const swPushMock = createSwPushMock(true);
    swPushMock.__subjects.subscription$.next(mockSubscription as unknown as PushSubscription);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SwPush, useValue: swPushMock },
      ],
    });

    const service = TestBed.inject(PushNotificationService);
    httpMock = TestBed.inject(HttpTestingController);

    expect(service.status()).toBe('subscribed');

    const unsubPromise = service.unsubscribe();

    const delReq = await vi.waitFor(() =>
      httpMock.expectOne(
        (r) =>
          r.url === `${environment.apiUrl}/push/unsubscribe` &&
          r.params.get('endpoint') === 'https://push.example.com/sub/123',
      ),
    );
    expect(delReq.request.method).toBe('DELETE');
    expect(delReq.request.body).toEqual({ endpoint: 'https://push.example.com/sub/123' });
    delReq.flush({});

    const result = await unsubPromise;
    expect(result).toBe(true);
    expect(swPushMock.unsubscribe).toHaveBeenCalledTimes(1);
    expect(service.status()).not.toBe('subscribed');
  });

  it('sends a test push notification via POST /api/push/test?forcePush=true', async () => {
    mockBrowserApis('granted');
    const swPushMock = createSwPushMock(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SwPush, useValue: swPushMock },
      ],
    });

    const service = TestBed.inject(PushNotificationService);
    httpMock = TestBed.inject(HttpTestingController);

    const testPromise = service.sendTestPush(true);

    const req = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/push/test` && r.params.get('forcePush') === 'true',
    );
    expect(req.request.method).toBe('POST');
    req.flush({});

    expect(await testPromise).toBe(true);
  });

  it('navigates when a notification click contains a route', () => {
    mockBrowserApis('granted');
    const swPushMock = createSwPushMock(true);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SwPush, useValue: swPushMock },
      ],
    });

    TestBed.inject(PushNotificationService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    swPushMock.__subjects.notificationClicks$.next({
      action: 'default',
      notification: {
        title: 'Tarea pendiente',
        data: { route: '/home' },
      },
    });

    expect(navSpy).toHaveBeenCalledWith('/home');
  });
});
