import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { BASECAMP_SCHEDULE_CONFIG, DEFAULT_COURTS, OFFICIAL_RATE_CARD_PACKAGES } from '../src/utils/defaultData.js';
import { applyDatabaseNameToSchema } from '../src/utils/schemaSql.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const ensureDatabaseAndSeed = async () => {
  const dbName = process.env.DB_NAME || 'volta-tenis-club';
  const schemaPath = path.resolve(__dirname, '../schema.sql');
  const schemaSql = applyDatabaseNameToSchema(fs.readFileSync(schemaPath, 'utf8'), dbName);

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '',
    multipleStatements: true,
  });

  try {
    await conn.query(schemaSql);

    // Idempotent column migrations for existing tables
    const migrations = [
      { table: 'users', column: 'saldo', alter: 'ADD COLUMN `saldo` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 AFTER `hourly_rate`' },
      { table: 'member_packages', column: 'used_sessions', alter: 'ADD COLUMN `used_sessions` DECIMAL(4, 1) NOT NULL DEFAULT 0.0 AFTER `remaining_sessions`' },
      { table: 'member_packages', column: 'saldo_used', alter: 'ADD COLUMN `saldo_used` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 AFTER `paid_amount`' },
      { table: 'member_packages', column: 'proof_url', alter: 'ADD COLUMN `proof_url` LONGTEXT NULL AFTER `va_number`' },
      { table: 'member_packages', column: 'purchase_date', alter: 'ADD COLUMN `purchase_date` DATETIME NULL AFTER `payment_status`' },
      { table: 'member_packages', column: 'expiry_date', alter: 'ADD COLUMN `expiry_date` DATETIME NULL AFTER `purchase_date`' },
      { table: 'dues', column: 'proof_url', alter: 'ADD COLUMN `proof_url` LONGTEXT NULL AFTER `va_number`' },
      { table: 'dues', column: 'reject_reason', alter: 'ADD COLUMN `reject_reason` TEXT NULL AFTER `notes`' },
      { table: 'payments', column: 'proof_url', alter: 'ADD COLUMN `proof_url` LONGTEXT NULL AFTER `payment_method`' },
      { table: 'payments', column: 'status', alter: "ADD COLUMN `status` VARCHAR(50) NOT NULL DEFAULT 'Menunggu Verifikasi' AFTER `notes`" },
      { table: 'bookings', column: 'court_location_id', alter: 'ADD COLUMN `court_location_id` VARCHAR(64) NULL AFTER `court_id`' },
      { table: 'bookings', column: 'junior_group_session_id', alter: 'ADD COLUMN `junior_group_session_id` VARCHAR(128) NULL AFTER `package_name`' },
      { table: 'bookings', column: 'rain_condition', alter: 'ADD COLUMN `rain_condition` VARCHAR(50) NULL AFTER `rain_policy`' },
      { table: 'bookings', column: 'session_deduction', alter: 'ADD COLUMN `session_deduction` DECIMAL(4, 1) NOT NULL DEFAULT 1.0 AFTER `rain_condition`' },
      { table: 'bookings', column: 'saldo_used', alter: 'ADD COLUMN `saldo_used` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 AFTER `paid_amount`' },
      { table: 'bookings', column: 'saldo_refunded', alter: 'ADD COLUMN `saldo_refunded` DECIMAL(12, 2) NOT NULL DEFAULT 0.00 AFTER `saldo_used`' },
      { table: 'bookings', column: 'member_confirmed_at', alter: 'ADD COLUMN `member_confirmed_at` DATETIME NULL AFTER `coach_ready`' },
      { table: 'bookings', column: 'cancelled_by', alter: 'ADD COLUMN `cancelled_by` VARCHAR(128) NULL AFTER `verified_by_admin`' },
      { table: 'bookings', column: 'cancelled_at', alter: 'ADD COLUMN `cancelled_at` DATETIME NULL AFTER `cancelled_by`' },
      { table: 'bookings', column: 'cancel_reason', alter: 'ADD COLUMN `cancel_reason` TEXT NULL AFTER `cancelled_at`' },
      { table: 'invite_tokens', column: 'target_email', alter: 'ADD COLUMN `target_email` VARCHAR(255) NULL AFTER `role`' },
      { table: 'invite_tokens', column: 'target_name', alter: 'ADD COLUMN `target_name` VARCHAR(255) NULL AFTER `target_email`' },
      { table: 'invite_tokens', column: 'pin_hash', alter: 'ADD COLUMN `pin_hash` VARCHAR(255) NULL AFTER `target_name`' },
      { table: 'invite_tokens', column: 'pin_attempts', alter: 'ADD COLUMN `pin_attempts` INT NOT NULL DEFAULT 0 AFTER `pin_hash`' },
    ];

    for (const m of migrations) {
      const [cols] = await conn.execute(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [dbName, m.table, m.column]
      );
      if (cols.length === 0) {
        await conn.query(`ALTER TABLE \`${m.table}\` ${m.alter}`);
      }
    }

    const [juniorSessionIndexes] = await conn.execute(
      `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'bookings' AND INDEX_NAME = ?`,
      [dbName, 'idx_bookings_junior_group_session']
    );
    if (juniorSessionIndexes.length === 0) {
      await conn.query(
        'ALTER TABLE `bookings` ADD INDEX `idx_bookings_junior_group_session` (`junior_group_session_id`)'
      );
    }

    // Ensure decimal precision on session columns (supports 0.5 rain deduction)
    await conn.query(`
      ALTER TABLE \`member_packages\`
        MODIFY COLUMN \`session_count\` DECIMAL(4, 1) NOT NULL DEFAULT 1.0,
        MODIFY COLUMN \`remaining_sessions\` DECIMAL(4, 1) NOT NULL DEFAULT 1.0,
        MODIFY COLUMN \`used_sessions\` DECIMAL(4, 1) NOT NULL DEFAULT 0.0;
      ALTER TABLE \`dues\`
        MODIFY COLUMN \`session_count\` DECIMAL(4, 1) NOT NULL DEFAULT 1.0,
        MODIFY COLUMN \`remaining_sessions\` DECIMAL(4, 1) NOT NULL DEFAULT 1.0;
    `);

    // Seed club_settings basecamp_schedule if absent
    const [settingRows] = await conn.execute(
      'SELECT setting_key FROM club_settings WHERE setting_key = ?',
      ['basecamp_schedule']
    );
    if (settingRows.length === 0) {
      await conn.execute(
        'INSERT INTO club_settings (setting_key, config_json, updated_by) VALUES (?, ?, ?)',
        ['basecamp_schedule', JSON.stringify(BASECAMP_SCHEDULE_CONFIG), 'system_seed']
      );
    }

    // Seed default courts if empty
    const [courtRows] = await conn.execute('SELECT COUNT(*) AS cnt FROM courts');
    if (courtRows[0].cnt === 0) {
      for (const c of DEFAULT_COURTS) {
        await conn.execute(
          `INSERT INTO courts (id, name, location_id, location_name, address, type, environment, surface, price_per_hour, is_indoor, is_active, max_concurrent_sessions, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.id,
            c.name,
            c.locationId,
            c.locationName,
            c.address,
            c.type,
            c.environment,
            c.surface,
            c.pricePerHour,
            c.isIndoor ? 1 : 0,
            c.isActive ? 1 : 0,
            c.maxConcurrentSessions,
            c.description,
          ]
        );
      }
    }

    // Seed official packages if empty
    const [pkgRows] = await conn.execute('SELECT COUNT(*) AS cnt FROM packages');
    if (pkgRows[0].cnt === 0) {
      for (const p of OFFICIAL_RATE_CARD_PACKAGES) {
        await conn.execute(
          `INSERT INTO packages (id, category, category_name, package_type, allowed_court_types_json, badge, name, price, session_count, duration, court_note, court_policy, coach_policy, description, features_json, popular, bg_gradient, theme_color, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            p.id,
            p.category,
            p.categoryName || '',
            p.packageType || p.category,
            JSON.stringify(p.allowedCourtTypes || ['basecamp', 'out_basecamp']),
            p.badge || '',
            p.name,
            p.price,
            p.sessionCount,
            p.duration || '',
            p.courtNote || '',
            p.courtPolicy || '',
            p.coachPolicy || '',
            p.description || '',
            JSON.stringify(p.features || []),
            p.popular ? 1 : 0,
            p.bgGradient || '',
            p.themeColor || '',
          ]
        );
      }
    }

    const juniorGroupPackage = OFFICIAL_RATE_CARD_PACKAGES.find(
      (pkg) => pkg.id === 'rc_junior_group'
    );
    if (juniorGroupPackage) {
      await conn.execute(
        `UPDATE packages
         SET duration = ?, court_note = ?, court_policy = ?, coach_policy = ?,
             description = ?, features_json = ?
         WHERE id = ?
           AND (
             LOWER(COALESCE(duration, '')) LIKE '%08:00%'
             OR LOWER(COALESCE(court_note, '')) LIKE '%basecamp polonia kosek%'
             OR LOWER(COALESCE(description, '')) LIKE '%setiap hari minggu%'
           )`,
        [
          juniorGroupPackage.duration || '',
          juniorGroupPackage.courtNote || '',
          juniorGroupPackage.courtPolicy || '',
          juniorGroupPackage.coachPolicy || '',
          juniorGroupPackage.description || '',
          JSON.stringify(juniorGroupPackage.features || []),
          juniorGroupPackage.id,
        ]
      );
    }

    console.log('✅ Database MySQL dan data awal berhasil diinisialisasi.');
  } finally {
    await conn.end();
  }
};

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  ensureDatabaseAndSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ Gagal inisialisasi database MySQL:', err.message);
      process.exit(1);
    });
}
