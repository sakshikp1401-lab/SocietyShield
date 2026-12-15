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
    await db.exec(
      readFileSync(
        "supabase/migrations/20261215000200_redevelopment.sql",
        "utf8",
      ),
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
    const publish = async (
      sid: string,
      restricted: boolean,
      previous: string | null = null,
      payload = "JVBERi0xLjQ=",
    ) =>
      (
        await db.query<{ id: string }>(
          "select publish_pdf($1,$2,'Report','Report',$3,'Changes',$4) id",
          [sid, previous, restricted, payload],
        )
      ).rows[0].id;
    const first = await publish(a, false);
    const secret = await publish(a, true);
    await expect(publish(a, false, null, "QmFk")).rejects.toThrow();
    expect(await rows("select * from vault_versions")).toHaveLength(2);
    await as(1);
    const next = await publish(a, true, first);
    await expect(publish(a, false, first)).rejects.toThrow(/duplicate/);
    const post = (society: string, vid: string, why = "Waiting") =>
      db.query(
        "select post_stage($1,'review','Delayed','2026-12-01',null,$2,'Review',$3)",
        [society, why, vid],
      );
    await expect(post(a, secret)).rejects.toThrow(/member-visible/);
    await expect(post(b, first)).rejects.toThrow(/member-visible/);
    await expect(post(a, first, "")).rejects.toThrow();
    await post(a, first);
    const other = await publish(b, false);
    await as(2);
    expect(
      await rows("select revision from vault_versions order by revision"),
    ).toEqual([{ revision: 1 }, { revision: 2 }]);
    expect(await rows("select evidence from stage_updates")).toEqual([
      { evidence: first },
    ]);
    for (const id of [secret, other])
      expect(await rows("select fetch_pdf('" + id + "') pdf")).toEqual([
        { pdf: null },
      ]);
    expect(await rows("select fetch_pdf('" + next + "') pdf")).toEqual([
      { pdf: "JVBERi0xLjQ=" },
    ]);
    await expect(post(a, next)).rejects.toThrow(/Staff/);
    await expect(publish(a, false)).rejects.toThrow(/Staff/);
    await expect(db.exec("delete from stage_updates")).rejects.toThrow(
      /permission denied/,
    );
    await as(0);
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
