-- CreateEnum
CREATE TYPE "ProjectStage" AS ENUM ('IDEA', 'DESIGN', 'BUILD', 'TEST', 'DONE');

-- CreateEnum
CREATE TYPE "ProjectKind" AS ENUM ('HARDWARE', 'FIRMWARE', 'SOFTWARE');

-- CreateEnum
CREATE TYPE "ProjectEntryKind" AS ENUM ('NOTE', 'DECISION', 'PROBLEM', 'STAGE', 'RELEASE', 'MILESTONE', 'HOLD', 'RESUME');

-- CreateEnum
CREATE TYPE "ProjectPartStatus" AS ENUM ('TO_ORDER', 'ORDERED', 'IN_STOCK');

-- CreateTable
CREATE TABLE "projects_projects" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "summary" VARCHAR(300) NOT NULL DEFAULT '',
    "about" TEXT NOT NULL DEFAULT '',
    "kinds" "ProjectKind"[],
    "stage" "ProjectStage" NOT NULL DEFAULT 'IDEA',
    "idea_on" DATE,
    "design_on" DATE,
    "build_on" DATE,
    "test_on" DATE,
    "done_on" DATE,
    "hold_since" DATE,
    "hold_reason" VARCHAR(200),
    "target_on" DATE,
    "budget" DECIMAL(12,2),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "cover_id" INTEGER,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "activity_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archived_at" TIMESTAMP(3),
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects_milestones" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "stage" "ProjectStage" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "due_on" DATE,
    "done_on" DATE,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects_entries" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "kind" "ProjectEntryKind" NOT NULL,
    "day" DATE NOT NULL,
    "text" TEXT NOT NULL DEFAULT '',
    "stage" "ProjectStage",
    "solved" BOOLEAN NOT NULL DEFAULT false,
    "milestone_id" INTEGER,
    "release_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects_files" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "size" BIGINT NOT NULL,
    "mime" VARCHAR(255),
    "storage_key" TEXT NOT NULL,
    "has_thumbnail" BOOLEAN NOT NULL DEFAULT false,
    "width" INTEGER,
    "height" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "projects_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects_entry_files" (
    "entry_id" INTEGER NOT NULL,
    "file_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "projects_entry_files_pkey" PRIMARY KEY ("entry_id","file_id")
);

-- CreateTable
CREATE TABLE "projects_parts" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "reference" VARCHAR(120) NOT NULL DEFAULT '',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(12,4) NOT NULL DEFAULT 0,
    "supplier" VARCHAR(80) NOT NULL DEFAULT '',
    "url" VARCHAR(500),
    "status" "ProjectPartStatus" NOT NULL DEFAULT 'TO_ORDER',
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_parts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects_releases" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "kind" "ProjectKind" NOT NULL,
    "released_on" DATE,
    "planned_on" DATE,
    "notes" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects_release_files" (
    "release_id" INTEGER NOT NULL,
    "file_id" INTEGER NOT NULL,

    CONSTRAINT "projects_release_files_pkey" PRIMARY KEY ("release_id","file_id")
);

-- CreateTable
CREATE TABLE "projects_links" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "url" VARCHAR(500) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "projects_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "projects_articles" (
    "project_id" INTEGER NOT NULL,
    "title" VARCHAR(200) NOT NULL DEFAULT '',
    "content" TEXT NOT NULL DEFAULT '',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_articles_pkey" PRIMARY KEY ("project_id")
);

-- CreateTable
CREATE TABLE "projects_settings" (
    "user_id" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL,

    CONSTRAINT "projects_settings_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "projects_projects_cover_id_key" ON "projects_projects"("cover_id");

-- CreateIndex
CREATE INDEX "projects_projects_user_id_deleted_at_archived_at_idx" ON "projects_projects"("user_id", "deleted_at", "archived_at");

-- CreateIndex
CREATE INDEX "projects_milestones_project_id_idx" ON "projects_milestones"("project_id");

-- CreateIndex
CREATE INDEX "projects_entries_project_id_day_id_idx" ON "projects_entries"("project_id", "day" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "projects_entries_milestone_id_idx" ON "projects_entries"("milestone_id");

-- CreateIndex
CREATE INDEX "projects_entries_release_id_idx" ON "projects_entries"("release_id");

-- CreateIndex
CREATE UNIQUE INDEX "projects_files_storage_key_key" ON "projects_files"("storage_key");

-- CreateIndex
CREATE INDEX "projects_files_project_id_idx" ON "projects_files"("project_id");

-- CreateIndex
CREATE INDEX "projects_entry_files_file_id_idx" ON "projects_entry_files"("file_id");

-- CreateIndex
CREATE INDEX "projects_parts_project_id_idx" ON "projects_parts"("project_id");

-- CreateIndex
CREATE INDEX "projects_releases_project_id_idx" ON "projects_releases"("project_id");

-- CreateIndex
CREATE INDEX "projects_release_files_file_id_idx" ON "projects_release_files"("file_id");

-- CreateIndex
CREATE INDEX "projects_links_project_id_idx" ON "projects_links"("project_id");

-- AddForeignKey
ALTER TABLE "projects_projects" ADD CONSTRAINT "projects_projects_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_projects" ADD CONSTRAINT "projects_projects_cover_id_fkey" FOREIGN KEY ("cover_id") REFERENCES "projects_files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_milestones" ADD CONSTRAINT "projects_milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_entries" ADD CONSTRAINT "projects_entries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_entries" ADD CONSTRAINT "projects_entries_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "projects_milestones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_entries" ADD CONSTRAINT "projects_entries_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "projects_releases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_files" ADD CONSTRAINT "projects_files_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_entry_files" ADD CONSTRAINT "projects_entry_files_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "projects_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_entry_files" ADD CONSTRAINT "projects_entry_files_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "projects_files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_parts" ADD CONSTRAINT "projects_parts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_releases" ADD CONSTRAINT "projects_releases_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_release_files" ADD CONSTRAINT "projects_release_files_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "projects_releases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_release_files" ADD CONSTRAINT "projects_release_files_file_id_fkey" FOREIGN KEY ("file_id") REFERENCES "projects_files"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_links" ADD CONSTRAINT "projects_links_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_articles" ADD CONSTRAINT "projects_articles_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects_projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects_settings" ADD CONSTRAINT "projects_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
