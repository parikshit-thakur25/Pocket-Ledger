-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "next_expected_date" DATE NOT NULL,
    "carried_forward_paise" INTEGER NOT NULL DEFAULT 0,
    "end_date" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "money_receipts" (
    "id" TEXT NOT NULL,
    "cycle_id" TEXT NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "received_date" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "money_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_spending" (
    "id" TEXT NOT NULL,
    "cycle_id" TEXT NOT NULL,
    "spending_date" DATE NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_spending_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_expires_at_idx" ON "sessions"("user_id", "expires_at");

-- CreateIndex
CREATE INDEX "cycles_user_id_start_date_idx" ON "cycles"("user_id", "start_date");

-- CreateIndex
CREATE INDEX "money_receipts_cycle_id_received_date_idx" ON "money_receipts"("cycle_id", "received_date");

-- CreateIndex
CREATE UNIQUE INDEX "daily_spending_cycle_id_spending_date_key" ON "daily_spending"("cycle_id", "spending_date");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "money_receipts" ADD CONSTRAINT "money_receipts_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_spending" ADD CONSTRAINT "daily_spending_cycle_id_fkey" FOREIGN KEY ("cycle_id") REFERENCES "cycles"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Partial unique index: at most one active cycle (end_date IS NULL) per user
CREATE UNIQUE INDEX "cycles_one_active_per_user" ON "cycles"("user_id") WHERE "end_date" IS NULL;

-- Monetary & date integrity CHECK constraints
ALTER TABLE "cycles" ADD CONSTRAINT "cycles_next_expected_after_start" CHECK ("next_expected_date" > "start_date");
ALTER TABLE "money_receipts" ADD CONSTRAINT "money_receipts_amount_positive" CHECK ("amount_paise" > 0);
ALTER TABLE "daily_spending" ADD CONSTRAINT "daily_spending_amount_non_negative" CHECK ("amount_paise" >= 0);
