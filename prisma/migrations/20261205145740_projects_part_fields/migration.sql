-- AlterTable
ALTER TABLE "projects_parts" ADD COLUMN     "footprint" VARCHAR(160) NOT NULL DEFAULT '',
ADD COLUMN     "manufacturer" VARCHAR(120) NOT NULL DEFAULT '',
ADD COLUMN     "mpn" VARCHAR(120) NOT NULL DEFAULT '',
ADD COLUMN     "notes" VARCHAR(500) NOT NULL DEFAULT '',
ADD COLUMN     "part_number" VARCHAR(80) NOT NULL DEFAULT '',
ALTER COLUMN "reference" SET DATA TYPE VARCHAR(2000);

-- AlterTable
ALTER TABLE "projects_projects" ADD COLUMN     "part_columns" TEXT[] DEFAULT ARRAY[]::TEXT[];
