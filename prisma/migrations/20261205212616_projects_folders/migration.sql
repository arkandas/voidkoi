-- AlterTable
ALTER TABLE "projects_files" ADD COLUMN     "folder_id" INTEGER;

-- CreateTable
CREATE TABLE "projects_folders" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "parent_id" INTEGER,
    "name" VARCHAR(255) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "projects_folders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects_admin_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "max_upload_bytes" BIGINT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_admin_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "projects_folders_project_id_parent_id_idx" ON "projects_folders"("project_id", "parent_id");

-- CreateIndex
CREATE INDEX "projects_files_folder_id_idx" ON "projects_files"("folder_id");

-- AddForeignKey
ALTER TABLE "projects_folders" ADD CONSTRAINT "projects_folders_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_folders" ADD CONSTRAINT "projects_folders_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "projects_folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_files" ADD CONSTRAINT "projects_files_folder_id_fkey" FOREIGN KEY ("folder_id") REFERENCES "projects_folders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
