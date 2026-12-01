## 1
model SubscriptionUsage {
  manualUsage   Int @default(0)
  webhookUsage  Int @default(0)
  scheduleUsage Int @default(0)
  usedQuota     Int @default(0)
}

->


model SubscriptionUsage {
  id             String @id @default(uuid())
  subscriptionId String
  userId         String

  usedQuota      Int @default(0)

  periodStart    DateTime
  periodEnd      DateTime

  // Other existing fields and relations
}

2. 

rename priceVNd to price
