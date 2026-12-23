import { CloudWatchClient, PutMetricDataCommand, StandardUnit } from '@aws-sdk/client-cloudwatch';

export interface CloudWatchConfigSnapshot {
  enabled: boolean;
  region: string;
  namespace: string;
}

export function getCloudWatchConfig(): CloudWatchConfigSnapshot {
  const enabled = String(process.env.CLOUDWATCH_ENABLED || '').toLowerCase() === 'true';
  const region = (process.env.AWS_REGION || 'us-east-1').trim();
  const namespace = (process.env.CLOUDWATCH_NAMESPACE || 'CS439/KestrelGoods').trim();
  return { enabled, region, namespace };
}

let cachedClient: CloudWatchClient | null = null;
let cachedRegion: string | null = null;

function getClient(region: string): CloudWatchClient {
  if (!cachedClient || cachedRegion !== region) {
    cachedClient = new CloudWatchClient({ region });
    cachedRegion = region;
  }
  return cachedClient;
}

export async function publishMetric(
  metricName: string,
  value: number,
  unit: StandardUnit = StandardUnit.Count,
): Promise<void> {
  const config = getCloudWatchConfig();
  if (!config.enabled) return;

  try {
    const client = getClient(config.region);
    await client.send(
      new PutMetricDataCommand({
        Namespace: config.namespace,
        MetricData: [
          {
            MetricName: metricName,
            Value: value,
            Unit: unit,
            Timestamp: new Date(),
            Dimensions: [{ Name: 'Application', Value: 'KestrelGoods' }],
          },
        ],
      }),
    );
  } catch (err) {
    // Do not interrupt checkout or storefront flows if CloudWatch IAM is pending.
    console.warn(
      `[cloudwatch] Skipped metric ${metricName}:`,
      err instanceof Error ? err.message : 'unknown error',
    );
  }
}
