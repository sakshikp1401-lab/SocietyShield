import { test, expect } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

test("two societies, three roles, scoped inserts and protected audit history", async () => {
  const db = new PGlite();
  const users = [1, 2, 3].map((n) => "00000000-0000-4000-8000-00000000000" + n);
  const as = (i: number) => db.exec("set request.uid='" + users[i] + "'");
  const rows = async (sql: string) => (await db.query(sql)).rows;
  try {
    await db.exec(`create role anon; create role authenticated;
 create schema auth; create table auth.users(id uuid primary key);
 grant usage on schema auth to authenticated;
 create function auth.uid() returns uuid language sql as $$select current_setting('request.uid')::uuid$$;`);
    for (const u of users)
      await db.query("insert into auth.users values($1)", [u]);
    await db.exec(
      readFileSync("supabase/migrations/20261215000100_foundation.sql", "utf8"),
    );
    await db.exec("set role authenticated");
    const create = async (i: number) => {
      await as(i);
      return (
        await db.query<{ id: string }>("select create_society('Demo') id")
      ).rows[0].id;
    };
    const b = await create(1),
      a = await create(0);
    await db.exec(`insert into memberships values ('${a}','${users[1]}','committee'),('${a}','${users[2]}','member');
 insert into buildings values ('${a}','${a}','West');
 insert into flats values ('${a}','${a}','101')`);
    expect(await rows("select * from societies")).toHaveLength(1);
    expect(await rows("select * from activity")).toHaveLength(6);
    await expect(
      db.exec(`insert into buildings(society_id,name) values ('${b}','East')`),
    ).rejects.toThrow(/row-level/);
    await as(1);
    expect(await rows("select * from societies")).toHaveLength(2);
    await expect(
      db.exec(`insert into flats values ('${b}','${a}','1')`),
    ).rejects.toThrow(/foreign key/);
    for (const i of [1, 2]) {
      await as(i);
      expect(
        await rows(`select * from activity where society_id='${a}'`),
      ).toHaveLength(0);
      expect(
        await rows(`select * from memberships where society_id='${a}'`),
      ).toHaveLength(1);
      expect(await rows("select * from flats")).toHaveLength(1);
      await expect(
        db.exec(
          `insert into buildings(society_id,name) values ('${a}','Denied')`,
        ),
      ).rejects.toThrow(/row-level/);
      await expect(
        db.exec("update memberships set role='admin'"),
      ).rejects.toThrow(/permission denied/);
    }
    await as(0);
    await expect(db.exec("delete from activity")).rejects.toThrow(
      /permission denied/,
    );
    await db.exec("set role anon");
    await expect(db.exec("select * from flats")).rejects.toThrow(
      /permission denied/,
    );
  } finally {
    await db.close();
  }
}, 60000);
