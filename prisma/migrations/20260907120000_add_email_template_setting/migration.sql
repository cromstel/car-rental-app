-- CreateTable
CREATE TABLE "EmailTemplateSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "templateKey" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "htmlBody" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailTemplateSetting_templateKey_key" ON "EmailTemplateSetting"("templateKey");
