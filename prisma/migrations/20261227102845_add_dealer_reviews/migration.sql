-- CreateTable
CREATE TABLE "dealer_reviews" (
    "id" SERIAL NOT NULL,
    "dealerId" INTEGER NOT NULL,
    "authorId" INTEGER NOT NULL,
    "rating" INTEGER NOT NULL,
    "text" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dealer_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dealer_reviews_dealerId_authorId_key" ON "dealer_reviews"("dealerId", "authorId");

-- AddForeignKey
ALTER TABLE "dealer_reviews" ADD CONSTRAINT "dealer_reviews_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "dealers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dealer_reviews" ADD CONSTRAINT "dealer_reviews_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
