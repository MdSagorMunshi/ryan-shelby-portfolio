import { createMocks } from 'node-mocks-http';
import handler from '../visit-count';
import { PrismaClient } from '@prisma/client';

// Mock the PrismaClient
jest.mock('@prisma/client', () => {
  const mPrismaClient = {
    visitCount: {
      upsert: jest.fn(),
    },
  };
  return { PrismaClient: jest.fn(() => mPrismaClient) };
});

describe('/api/visit-count', () => {
  let prisma: PrismaClient;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = new PrismaClient();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    (console.error as jest.Mock).mockRestore();
  });

  it('returns 405 Method Not Allowed for GET request', async () => {
    const { req, res } = createMocks({
      method: 'GET',
    });

    await handler(req as any, res as any);

    expect(res._getStatusCode()).toBe(405);
    expect(res._getHeaders().allow).toEqual(['POST']);
    expect(res._getData()).toBe('Method GET Not Allowed');
  });

  it('returns 200 and updates count for POST request', async () => {
    const mUpsert = (new PrismaClient().visitCount.upsert as jest.Mock).mockResolvedValue({
      id: 1,
      count: 42,
    });

    const { req, res } = createMocks({
      method: 'POST',
    });

    await handler(req as any, res as any);

    expect(mUpsert).toHaveBeenCalledWith({
      where: { id: 1 },
      update: { count: { increment: 1 } },
      create: { id: 1, count: 1 },
    });
    expect(res._getStatusCode()).toBe(200);
    expect(JSON.parse(res._getData())).toEqual({ count: 42 });
  });

  it('returns 500 when database fails for POST request', async () => {
    const mUpsert = (new PrismaClient().visitCount.upsert as jest.Mock).mockRejectedValue(new Error('DB Error'));

    const { req, res } = createMocks({
      method: 'POST',
    });

    await handler(req as any, res as any);

    expect(console.error).toHaveBeenCalledWith('Failed to update visit count:', expect.any(Error));
    expect(res._getStatusCode()).toBe(500);
    expect(JSON.parse(res._getData())).toEqual({ error: 'Failed to update visit count' });
  });
});
