-- CreateTable
CREATE TABLE "sip_reminders" (
    "id" SERIAL NOT NULL,
    "advisorId" INTEGER NOT NULL,
    "sipPlanId" INTEGER NOT NULL,
    "dueDate" DATE NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sip_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sip_reminders_advisorId_isRead_idx" ON "sip_reminders"("advisorId", "isRead");

-- CreateIndex
CREATE INDEX "sip_reminders_advisorId_dueDate_idx" ON "sip_reminders"("advisorId", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "sip_reminders_sipPlanId_dueDate_key" ON "sip_reminders"("sipPlanId", "dueDate");

-- AddForeignKey
ALTER TABLE "sip_reminders" ADD CONSTRAINT "sip_reminders_advisorId_fkey" FOREIGN KEY ("advisorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sip_reminders" ADD CONSTRAINT "sip_reminders_sipPlanId_fkey" FOREIGN KEY ("sipPlanId") REFERENCES "sip_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
