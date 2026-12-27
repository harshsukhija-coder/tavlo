import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

let storage: S3Client | undefined
function bucket() {
  const {
    TAVLO_S3_ENDPOINT: endpoint,
    TAVLO_S3_REGION: region,
    TAVLO_S3_BUCKET: Bucket,
    TAVLO_S3_ACCESS_KEY_ID: accessKeyId,
    TAVLO_S3_SECRET_ACCESS_KEY: secretAccessKey,
  } = process.env
  if (!endpoint || !region || !Bucket || !accessKeyId || !secretAccessKey)
    throw Error('Product storage is not configured.')
  storage ??= new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  })
  return { storage, Bucket }
}

export const productImageName = (name: string) => /^(?:menu|dishes|0|[1-9]\d{0,9})\.webp$/.test(name)
export async function storeImage(name: string, data: Buffer) {
  if (!productImageName(name)) throw Error('Invalid product image name.')
  const { storage, Bucket } = bucket()
  await storage.send(
    new PutObjectCommand({
      Bucket,
      Key: 'catalogue/v1/' + name,
      Body: data,
      ContentType: 'image/webp',
      CacheControl: 'max-age=31536000, immutable',
    }),
  )
}
export async function readImage(name: string) {
  if (!productImageName(name)) return null
  const { storage, Bucket } = bucket()
  const result = await storage.send(new GetObjectCommand({ Bucket, Key: 'catalogue/v1/' + name }))
  return result.Body?.transformToByteArray()
}
