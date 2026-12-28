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
    await db.exec(
      readFileSync(
        "supabase/migrations/20261215000300_participation.sql",
        "utf8",
      ),
    );
    await db.exec(`alter table auth.users add column email text, add column email_confirmed_at timestamptz;
      insert into auth.users values('00000000-0000-4000-8000-000000000004','invite@example.org',now());
      update auth.users set email='other@example.org',email_confirmed_at=now() where email is null`);
    users.push("00000000-0000-4000-8000-000000000004");
    await db.exec(
      readFileSync("supabase/migrations/20261215000400_dashboard.sql", "utf8"),
    );
    await db.exec(
      readFileSync("supabase/migrations/20261217000100_wing_setup.sql", "utf8"),
    );
    await db.exec("alter table auth.users add column encrypted_password text");
    await db.exec(
      readFileSync(
        "supabase/migrations/20261217000200_invitation_entry.sql",
        "utf8",
      ),
    );
    await db.exec(
      "update auth.users set encrypted_password='existing' where email='other@example.org'",
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/20261217000300_password_first.sql",
        "utf8",
      ),
    );
    await db.exec(
      "insert into auth.users values ('00000000-0000-4000-8000-000000000005','fresh@example.org',now(),'generated'); set role authenticated;set request.uid='00000000-0000-4000-8000-000000000005'",
    );
    await expect(db.query("select create_society('Blocked')")).rejects.toThrow(
      /password/,
    );
    expect(await rows("select enter_workspace(null) result")).toEqual([
      { result: { password: true } },
    ]);
    await db.exec(
      "reset role;update auth.users set encrypted_password='changed' where email='fresh@example.org';set role authenticated",
    );
    expect(await rows("select enter_workspace(null) result")).toEqual([
      { result: {} },
    ]);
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
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/20261218000100_society_services.sql",
        "utf8",
      ),
    );
    await db.exec("set role authenticated");
    await db.exec("reset role");
    await db.exec(
      readFileSync(
        "supabase/migrations/20261218000200_utility_events.sql",
        "utf8",
      ),
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/20261218000300_password_session.sql",
        "utf8",
      ),
    );
    await db.exec(
      readFileSync("supabase/migrations/20261218000400_community.sql", "utf8"),
    );
    await db.exec(
      readFileSync("supabase/migrations/20261219000100_identity.sql", "utf8"),
    );
    await db.exec(
      readFileSync("supabase/migrations/20261219000200_households.sql", "utf8"),
    );
    await db.exec(
      readFileSync(
        "supabase/migrations/20261219000300_resident_directory.sql",
        "utf8",
      ),
    );
    for (const file of ["00100_alerts", "00200_agreements", "00300_chat"]) {
      await db.exec(
        readFileSync("supabase/migrations/202612200" + file + ".sql", "utf8"),
      );
    }
    await db.exec(`create table private.push_dispatch(key uuid primary key);
    insert into private.push_dispatch values('10000000-0000-4000-8000-000000000001');
    create table private.test_wakes(id serial);
    create function private.send_web() returns void language sql as $$insert into private.test_wakes default values$$;`);
    await db.exec(
      readFileSync(
        "supabase/migrations/20261221000100_mobile_push.sql",
        "utf8",
      ),
    );
    for (const file of [
      "20261222000100_community_alerts",
      "20261222000200_agreement_files",
    ])
      await db.exec(
        readFileSync("supabase/migrations/" + file + ".sql", "utf8"),
      );
    const session = async (method: string) =>
      db.query("select set_config('request.jwt.claims',$1,false)", [
        JSON.stringify({ amr: [{ method }] }),
      ]);
    await db.exec("set role authenticated");
    await session("otp");
    expect(await rows("select * from memberships")).toHaveLength(0);
    expect(await rows("select enter_workspace(null) result")).toEqual([
      { result: { password: true } },
    ]);
    await session("password");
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
    const save = (action: string, input: object, sid = a) =>
      db.query("select record_participation($1,$2,$3)", [
        sid,
        action,
        JSON.stringify(input),
      ]);
    const view = async (sid = a) =>
      (await db.query<{ data: any }>("select participation($1) data", [sid]))
        .rows[0].data;
    await as(2);
    await expect(view(b)).rejects.toThrow(/Membership/);
    await expect(
      save("meeting", { total: 1, held: "2026-01-01" }),
    ).rejects.toThrow(/Staff/);
    await save("ask", { question: "Is there a guarantee?" });
    await as(1);
    await save("ask", { question: "Staff question" });
    const id = (await view()).questions[0].id;
    await expect(save("reply", { id, assigned: users[2] })).rejects.toThrow(
      /reviewer/,
    );
    await save("reply", { id, assigned: users[0], answer: "Private answer" });
    await expect(
      save("offer", { source: secret, developer: "Test" }),
    ).rejects.toThrow(/member-visible/);
    await expect(
      save("offer", { source: other, developer: "Test" }),
    ).rejects.toThrow(/member-visible/);
    await save("offer", { source: first, developer: "Test", area: "0" });
    await save("meeting", { total: 1, held: "2026-01-01" });
    const entry = {
      id: (await view()).meetings[0].id,
      code: "M1",
      attendance: "Physical",
      decision: "Approved",
      consent: secret,
    };
    await expect(
      save("entry", { ...entry, attendance: "Absent" }),
    ).rejects.toThrow();
    await expect(save("entry", { ...entry, consent: first })).rejects.toThrow(
      /restricted/,
    );
    await save("entry", entry);
    await save("entry", { ...entry, attendance: "Eligible video" });
    await expect(save("entry", { ...entry, code: "M2" })).rejects.toThrow(
      /exceeds/,
    );
    expect((await view(b)).meetings).toHaveLength(0);
    await as(2);
    const member = await view();
    expect(member.questions).toHaveLength(1);
    expect(member.entries).toEqual([]);
    expect(member.reviewers).toEqual([]);
    expect(member.offers[0]).toMatchObject({ area: 0, rent: null });
    expect(member.meetings[0]).toMatchObject({
      approved: 1,
      consents: 1,
      video: 1,
      physical: 0,
    });
    await expect(save("entry", entry)).rejects.toThrow(/Staff/);
    await expect(db.exec("select * from private.register")).rejects.toThrow(
      /permission denied/,
    );
    await as(0);
    await save("reply", {
      id,
      assigned: users[0],
      answer: "Shared answer",
      publish: "yes",
    });
    await as(2);
    expect((await view()).questions[0]).not.toHaveProperty("author");
    expect((await view()).questions).toHaveLength(2);
    const desk = async (op: string, details: object = {}, society = a) =>
      (
        await db.query<{ result: any }>("select member_desk($1,$2,$3) result", [
          society,
          op,
          JSON.stringify(details),
        ])
      ).rows[0].result;
    const invite = {
      full_name: "Demo Resident",
      email: "Invite@Example.org",
      role: "member",
      building: a,
      flat: "101",
    };
    await expect(desk("invite", invite)).rejects.toThrow(/Admin/);
    await as(1);
    await expect(desk("list")).rejects.toThrow(/Admin/);
    await expect(desk("invite", invite, b)).rejects.toThrow();
    await as(0);
    await expect(
      desk("invite", { ...invite, role: "admin" }),
    ).rejects.toThrow();
    const pending = (await desk("invite", invite)).pending[0];
    await expect(desk("accept", pending)).rejects.toThrow(/unavailable/);
    await desk("cancel", pending);
    const replacement = (await desk("invite", invite)).pending[0];
    await as(3);
    await expect(desk("accept", pending)).rejects.toThrow(/unavailable/);
    expect(await desk("inbox")).toHaveLength(1);
    const send = (sid: string, id: string) =>
      db.query("select invite_recipient($1,$2) recipient", [sid, id]);
    const enter = (id: string | null) =>
      db.query("select enter_workspace($1) result", [id]);
    await expect(send(a, replacement.id)).rejects.toThrow(/Admin/);
    await expect(desk("accept", replacement)).rejects.toThrow(/password/);
    expect((await enter(null)).rows).toEqual([{ result: { password: true } }]);
    expect(await rows("select * from memberships")).toEqual([]);
    await as(0);
    await expect(send(a, pending.id)).rejects.toThrow(/unavailable/);
    expect((await send(a, replacement.id)).rows).toEqual([
      { recipient: "invite@example.org" },
    ]);
    await expect(send(a, replacement.id)).rejects.toThrow(/minute/);
    await as(1);
    await expect(send(b, replacement.id)).rejects.toThrow(/unavailable/);
    expect((await enter(replacement.id)).rows).toEqual([{ result: {} }]);
    await as(3);
    await db.exec(
      "reset role; update auth.users set encrypted_password='fictional' where email='invite@example.org'; set role authenticated",
    );
    await session("otp");
    expect((await enter(replacement.id)).rows).toEqual([
      { result: { password: true } },
    ]);
    await expect(desk("accept", replacement)).rejects.toThrow(/password/);
    await session("password");
    expect((await enter(pending.id)).rows).toEqual([{ result: {} }]);
    expect((await enter(replacement.id)).rows).toEqual([
      { result: { society: a } },
    ]);
    expect((await enter(replacement.id)).rows).toEqual([{ result: {} }]);
    expect(await rows("select flat from member_units")).toEqual([
      { flat: "101" },
    ]);
    const build = (sid: string, wings: object[]) =>
      db.query("select setup_wings($1,$2) count", [sid, JSON.stringify(wings)]);
    const west = { name: "West", start: 1, floors: 3, perFloor: 4 };
    const north = { name: "North", start: 0, floors: 2, perFloor: 2 };
    await expect(build(a, [north])).rejects.toThrow(/Admin/);
    await as(1);
    await expect(build(a, [north])).rejects.toThrow(/Admin/);
    await as(0);
    await expect(build(b, [west])).rejects.toThrow(/Admin/);
    await expect(build(a, [north, west])).rejects.toThrow(/already exists/);
    expect(
      await rows("select * from buildings where name='North'"),
    ).toHaveLength(0);
    await expect(build(a, [{ ...north, perFloor: 0 }])).rejects.toThrow();
    expect((await build(a, [north, { ...west, name: "A" }])).rows).toEqual([
      { count: 16 },
    ]);
    const wing = (
      await db.query<{ id: string }>(
        "select id from buildings where name='North'",
      )
    ).rows[0].id;
    const assign = (id: string) =>
      db.query("select assign_unit($1,$2,$3,'G02')", [a, id, wing]);
    await expect(
      assign("00000000-0000-4000-8000-000000000009"),
    ).rejects.toThrow();
    await db.query(
      "select save_identity($1,'Demo Admin','Secretary',$2,'G02','owner')",
      [a, wing],
    );
    await assign(users[3]);
    const household = (sid: string, type: string, n: number) =>
      db.query(
        "insert into flat_households values($1,$2,'G01',$3,$4) on conflict(society_id,building_id,flat) do update set household_type=excluded.household_type,residents=excluded.residents",
        [sid, wing, type, n],
      );
    await household(a, "Family", 4);
    await household(a, "Bachelors", 2);
    await expect(household(a, "Vacant", 1)).rejects.toThrow();
    await expect(household(a, "Family", 0)).rejects.toThrow();
    await expect(household(b, "Family", 1)).rejects.toThrow();
    expect(
      await rows("select household_type,residents from flat_households"),
    ).toEqual([{ household_type: "Bachelors", residents: 2 }]);
    await as(1);
    expect(await rows("select * from flat_households")).toEqual([]);
    await expect(household(a, "Family", 1)).rejects.toThrow();
    await as(2);
    expect(await rows("select * from flat_households")).toEqual([]);
    await expect(assign(users[3])).rejects.toThrow(/Admin/);
    expect(await rows("select * from member_units")).toHaveLength(0);
    await as(3);
    expect(await rows("select flat from member_units")).toEqual([
      { flat: "G02" },
    ]);
    await expect(desk("accept", replacement)).rejects.toThrow(/unavailable/);
    expect(await rows("select role from memberships")).toEqual([
      { role: "member" },
    ]);
    const board = (
      kind: string,
      evidence: string | null,
      parent: string | null = null,
    ) =>
      db.query<{ id: string }>(
        "insert into board_entries(society_id,kind,title,body,evidence,parent) values($1,$2,'Test','Details',$3,$4) returning id",
        [a, kind, evidence, parent],
      );
    await expect(db.query("select society_identity($1)", [b])).rejects.toThrow(
      /Membership/,
    );
    await expect(
      db.query(
        "select save_identity($1,'Resident','Secretary',$2,'G02','owner')",
        [a, wing],
      ),
    ).rejects.toThrow(/Admin/);
    await db.query(
      "select save_identity($1,'Demo Resident',null,null,null,null)",
      [a],
    );
    expect(
      (await db.query("select society_identity($1)->'admins' admins", [a]))
        .rows[0],
    ).toMatchObject({
      admins: [
        { name: "Demo Admin", office: "Secretary", flat: "North · G02" },
      ],
    });
    const countAt = (s: string, n: number | null) =>
      db.query("select my_household($1,$2) total", [s, n]);
    await expect(countAt(b, 4)).rejects.toThrow(/Membership/);
    await expect(countAt(a, 0)).rejects.toThrow();
    await expect(db.query("select flat_nameplates($1)", [b])).rejects.toThrow(
      /Membership/,
    );
    expect((await countAt(a, 4)).rows).toEqual([{ total: 4 }]);
    expect((await countAt(a, 3)).rows).toEqual([{ total: 3 }]);
    const plates = (
      await db.query<{ plates: { name: string; flat: string }[] }>(
        "select flat_nameplates($1) plates",
        [a],
      )
    ).rows[0].plates;
    expect(plates.filter((v) => v.flat === "G02").map((v) => v.name)).toEqual(
      expect.arrayContaining(["Demo Admin", "Demo Resident"]),
    );
    expect(Object.keys(plates[0]).sort()).toEqual(["building", "flat", "name"]);
    await as(0);
    expect(
      await rows("select residents from flat_households where flat='G01'"),
    ).toEqual([{ residents: 2 }]);
    await as(3);
    await expect(household(a, "Family", 3)).rejects.toThrow();
    expect(await rows("select * from flat_households")).toEqual([]);
    const notice = (tags: string[]) =>
      db.query(
        "insert into board_entries(society_id,kind,title,body,categories,original_language,translations) values($1,'Notice','Test','Details',$2,'en',$3)",
        [a, tags, JSON.stringify({ hi: { title: "सूचना", body: "पानी" } })],
      );
    await expect(notice(["Invalid"])).rejects.toThrow();
    await expect(
      db.query(
        "insert into board_entries(society_id,kind,title,body,posted_flat) values($1,'Notice','Test','Details','Fake')",
        [a],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "insert into board_entries(society_id,kind,title,body,original_language,translations) values($1,'Notice','Test','Details','en',$2)",
        [a, JSON.stringify({ en: { body: "override" } })],
      ),
    ).rejects.toThrow();
    const inbox = async (s = a, tags: string[] | null = null) =>
      (
        await db.query<{ box: { unread: number } }>(
          "select alert_inbox($1,$2) box",
          [s, tags],
        )
      ).rows[0].box;
    await as(2);
    await inbox(a, ["Water"]);
    await expect(inbox(b)).rejects.toThrow();
    await as(3);
    await as(0);
    const phone = (
      await db.query<{ id: string }>(
        "select alert_register(gen_random_uuid(),'android') id",
      )
    ).rows[0].id;
    await expect(
      db.query("select connect_android_push(gen_random_uuid(),repeat('x',50))"),
    ).rejects.toThrow();
    await db.query("select connect_android_push($1,repeat('a',50))", [phone]);
    await db.query("select connect_android_push($1,repeat('b',50))", [phone]);
    await as(3);
    await notice(["Event", "Celebration"]);
    await db.exec("reset role");
    expect(await rows("select * from private.test_wakes")).toHaveLength(1);
    const pushJobs = (
      await db.query<{
        jobs: { registration: string; device: string; notice: string }[];
      }>("select dispatch_web('10000000-0000-4000-8000-000000000001') jobs")
    ).rows[0].jobs;
    expect(pushJobs).toHaveLength(1);
    expect(pushJobs[0].registration).toBe("b".repeat(50));
    await db.query(
      "select dispatch_web('10000000-0000-4000-8000-000000000001',$1)",
      [JSON.stringify([{ ...pushJobs[0], status: "expired" }])],
    );
    expect(await rows("select * from private.android_push")).toHaveLength(0);
    expect(
      (
        await db.query<{ items: unknown[] }>("select alert_poll($1) items", [
          phone,
        ])
      ).rows[0].items,
    ).toHaveLength(1);
    await db.exec("set role authenticated");
    expect((await inbox()).unread).toBe(0);
    await as(0);
    expect((await inbox()).unread).toBe(1);
    await db.query("select alert_inbox($1,null,null,true)", [a]);
    expect((await inbox()).unread).toBe(0);
    await as(2);
    expect((await inbox()).unread).toBe(0);
    const chat = async (s: string, op: string, payload: object) =>
      (
        await db.query<{
          feed: { id: string; responses: { people: number }[] }[];
        }>("select community_chat($1,$2,$3) feed", [
          s,
          op,
          JSON.stringify(payload),
        ])
      ).rows[0].feed;
    const chatId = (
      await chat(a, "post", { body: "Party?", attendance: true })
    )[0].id;
    await expect(chat(b, "list", {})).rejects.toThrow();
    await expect(chat(a, "vote", { id: chatId, choice: 5 })).rejects.toThrow();
    await expect(
      db.query("select rental_schedule($1,$2,'{}')", [a, users[0]]),
    ).rejects.toThrow();
    await as(1);
    expect((await inbox()).unread).toBe(2);
    await expect(chat(b, "vote", { id: chatId, choice: 1 })).rejects.toThrow();
    await chat(a, "vote", { id: chatId, choice: 1, people: 3 });
    await chat(a, "react", { id: chatId, reaction: "👍" });
    const changed = await chat(a, "vote", { id: chatId, choice: 2 });
    expect(changed[0].responses).toHaveLength(1);
    expect(changed[0].responses[0].people).toBe(0);
    expect(await chat(a, "post", { id: chatId, body: "Great" })).toHaveLength(
      2,
    );
    await as(3);
    expect(
      await rows(
        "select posted_flat,categories from board_entries where kind='Notice'",
      ),
    ).toEqual([
      { posted_flat: "North · G02", categories: ["Event", "Celebration"] },
    ]);
    expect(
      await rows("select posted_by from board_entries where kind='Notice'"),
    ).toEqual([{ posted_by: "Demo Resident" }]);
    expect(
      await rows("select posted_role from board_entries where kind='Notice'"),
    ).toEqual([{ posted_role: "member" }]);
    await expect(board("Promise", null)).rejects.toThrow();
    await expect(board("Notice", first)).rejects.toThrow();
    await expect(
      db.query(
        "insert into board_entries(society_id,kind,title,body) values($1,'Notice','Other','Blocked')",
        [b],
      ),
    ).rejects.toThrow();
    await expect(
      db.query("select set_society_map($1,null)", [a]),
    ).rejects.toThrow(/Admin/);
    await as(1);
    await expect(board("Contract", secret)).rejects.toThrow();
    const promise = (await board("Contract", first)).rows[0].id;
    await expect(board("Verified", null, promise)).rejects.toThrow();
    await board("Verified", first, promise);
    await db.query(
      "select save_identity($1,'Demo Committee',null,null,null,null)",
      [a],
    );
    await board("Notice", null);
    const shares = async (op: string, token: string | null = null) =>
      (
        await db.query<{ v: any }>("select status_links($1,$2,$3) v", [
          a,
          op,
          token,
        ])
      ).rows[0].v;
    const share = (await shares("create"))[0];
    await as(2);
    await expect(shares("create")).rejects.toThrow();
    expect(await rows("select * from board_entries")).toHaveLength(4);
    await db.exec("set role anon");
    const snapshot = async () =>
      (await db.query<{ v: any }>("select open_status($1) v", [share.id]))
        .rows[0].v;
    expect(Object.keys(await snapshot()).sort()).toEqual([
      "complete",
      "date",
      "delayed",
    ]);
    await db.exec("set role authenticated");
    await as(0);
    await shares("revoke", share.id);
    const basic = (
      await db.query<{ s: string }>(
        "select register_society('Garden','Test Road, Pune',false) s",
      )
    ).rows[0].s;
    await expect(db.query("select participation($1)", [basic])).rejects.toThrow(
      /not active/,
    );
    await db.query(
      "insert into service_requests(society_id,service) values($1,'water')",
      [basic],
    );
    await db.query("select set_residency($1,$2,'owner',true,null)", [
      a,
      users[3],
    ]);
    const tenant = () =>
      db.query("select tenant_invite($1,'Guest','guest@example.org') id", [a]);
    await as(2);
    await expect(tenant()).rejects.toThrow(/permission/);
    await expect(
      db.query("select set_residency($1,$2,'owner',true,null)", [a, users[3]]),
    ).rejects.toThrow(/Admin/);
    await as(3);
    const tid = (await tenant()).rows[0].id as string;
    await send(a, tid);
    await expect(db.query("select my_household($1,2)", [a])).rejects.toThrow(
      /occupants/,
    );
    await db.exec(
      "begin; reset role; insert into auth.users(id,email,email_confirmed_at,encrypted_password) values('00000000-0000-4000-8000-000000000010','guest@example.org',now(),null); update auth.users set encrypted_password='new' where email='guest@example.org';set role authenticated; set request.uid='00000000-0000-4000-8000-000000000010'",
    );
    expect((await enter(tid)).rows).toEqual([{ result: { agreement: tid } }]);
    expect(await rows("select * from memberships")).toEqual([]);
    await db.query(
      "select agreement_files(null,$1,'request',((now() at time zone 'Asia/Kolkata')::date+3)::text)",
      [tid],
    );
    await as(1);
    await db.query(
      "select agreement_files($1,$2,'approve',((now() at time zone 'Asia/Kolkata')::date+3)::text)",
      [a, tid],
    );
    await db.exec("set request.uid='00000000-0000-4000-8000-000000000010'");
    expect((await enter(tid)).rows).toEqual([{ result: { society: a } }]);
    await db.exec(
      "reset role; select private.agreement_remind((now() at time zone 'Asia/Kolkata')::date+4); select private.agreement_remind((now() at time zone 'Asia/Kolkata')::date+4);",
    );
    expect(
      await rows(
        "select recipient from private.alerts where summary like 'Agreement overdue%'",
      ),
    ).toHaveLength(3);
    await db.exec("rollback");
    await as(3);
    const fileAction = (action: string, value: string | null = null) =>
      db.query<{ v: unknown }>("select agreement_files($1,$2,$3,$4) v", [
        a,
        tid,
        action,
        value,
      ]);
    await as(2);
    await expect(fileAction("download")).rejects.toThrow();
    await as(3);
    await expect(fileAction("upload", "aGVsbG8=")).rejects.toThrow();
    const due = (
      await db.query<{ day: string }>(
        "select ((now() at time zone 'Asia/Kolkata')::date + 7)::text as day",
      )
    ).rows[0].day;
    await fileAction("request", due);
    await expect(fileAction("approve", due)).rejects.toThrow();
    await as(1);
    await fileAction("approve", due);
    const pdf = Buffer.from("%PDF-1.4\nFictional document\n%%EOF").toString(
      "base64",
    );
    await expect(fileAction("upload", pdf)).rejects.toThrow();
    await as(3);
    await fileAction("upload", pdf);
    expect((await fileAction("download")).rows[0].v).toBe(pdf);
    await as(1);
    await expect(fileAction("download")).rejects.toThrow();
    await as(3);
    await expect(
      db.query(
        "insert into service_requests(society_id,service) values($1,'water')",
        [a],
      ),
    ).rejects.toThrow();
    await as(0);
    const residentEntry = (await desk("list")).pending.find(
      (p: { id: string }) => p.id === tid,
    );
    expect(residentEntry.unit).toBe("North · G02");
    expect(residentEntry.role).toBe("member");
    await db.query("select set_residency($1,$2,'owner',false,null)", [
      a,
      users[3],
    ]);
    await expect(send(a, tid)).rejects.toThrow(/unavailable/);
    expect(await snapshot()).toBeNull();
    await db.exec("reset role");
    await db.query(
      "insert into private.utility_sources(society_id,kind,key_digest) values($1,'water',sha256(convert_to(repeat('a',64),'UTF8'))),($1,'power',sha256(convert_to(repeat('b',64),'UTF8')))",
      [a],
    );
    await db.exec("set role anon");
    const source = async (k: string) =>
      db.query("select set_config('request.headers',$1,false)", [
        JSON.stringify({ "x-utility-key": k.repeat(64) }),
      ]);
    const report = async (
      i: number,
      level: number | null,
      power: string | null = null,
    ) =>
      (
        await db.query("select report_utility($1,$2,$3,'') result", [
          new Date(Date.now() - 90000 + i * 1000).toISOString(),
          level,
          power,
        ])
      ).rows[0].result;
    await source("z");
    await expect(report(1, 10)).rejects.toThrow(/Invalid source/);
    await source("a");
    await expect(report(1, 10)).rejects.toThrow(/disabled/);
    await db.exec("reset role");
    await db.query("update societies set sensor_water=true where id=$1", [a]);
    await db.exec("set role anon");
    await expect(report(1, 105)).rejects.toThrow(/Invalid level/);
    expect(await report(2, 20)).toBe("alert");
    expect(await report(1, 50)).toBe("ignored");
    expect(await report(3, 23)).toBe("updated");
    expect(await report(4, 25)).toBe("alert");
    await source("b");
    await expect(report(5, 40)).rejects.toThrow(/power/);
    expect(await report(6, null, "outage")).toBe("alert");
    expect(await report(7, null, "outage")).toBe("updated");
    expect(await report(8, null, "restored")).toBe("alert");
    await expect(rows("select * from utility_alerts")).rejects.toThrow();
    await db.exec("set role authenticated");
    await as(3);
    expect(await rows("select * from utility_alerts")).toHaveLength(4);
    await expect(rows("delete from utility_alerts")).rejects.toThrow();
    await as(0);
    expect(await rows("select * from utility_state")).toHaveLength(2);
    await as(2);
    expect(await rows("select * from utility_state")).toHaveLength(2);
    await db.exec("set request.uid='00000000-0000-4000-8000-000000000005'");
    expect(await rows("select * from utility_state")).toHaveLength(0);
    await db.exec("set role anon");
    await expect(view()).rejects.toThrow(/permission denied/);
    await expect(db.exec("select * from flats")).rejects.toThrow(
      /permission denied/,
    );
    await db.exec("reset role");
    await db.exec(
      readFileSync("supabase/migrations/20261223000100_platform.sql", "utf8"),
    );
    await db.exec(
      "insert into private.platform_admins values ('00000000-0000-4000-8000-000000000005');set role anon",
    );
    await expect(rows("select platform_manage()")).rejects.toThrow();
    await db.exec("set role authenticated");
    for (const i of [0, 1, 2]) {
      await as(i);
      await expect(rows("select platform_manage()")).rejects.toThrow(
        /Super Admin/,
      );
      await expect(
        rows("insert into private.platform_admins values(auth.uid())"),
      ).rejects.toThrow();
    }
    await as(0);
    await expect(rows("select create_society('Bypass')")).rejects.toThrow();
    const apply = () =>
      db.query<{ ticket: string }>(
        "select register_society('Orchid','Demo street',false) ticket",
      );
    const ticket = (await apply()).rows[0].ticket;
    await expect(apply()).rejects.toThrow(/pending/);
    expect(
      await rows(`select * from societies where id='${ticket}'`),
    ).toHaveLength(0);
    const operator = () =>
      db.exec("set request.uid='00000000-0000-4000-8000-000000000005'");
    await operator();
    await session("otp");
    await expect(rows("select platform_manage()")).rejects.toThrow();
    await session("password");
    expect(
      await rows("select platform_access()->>'operator' as allowed"),
    ).toEqual([{ allowed: "true" }]);
    await rows(`select platform_manage('${ticket}','approve')`);
    await expect(
      rows(`select platform_manage('${ticket}','approve')`),
    ).rejects.toThrow();
    await expect(
      rows(`select platform_manage('${ticket}','bogus',true)`),
    ).rejects.toThrow();
    await expect(rows(`select community_chat('${ticket}')`)).rejects.toThrow();
    for (const name of [
      "chat",
      "documents",
      "announcements",
      "water",
      "redevelopment",
    ])
      await rows(`select platform_manage('${a}','${name}',false)`);
    await as(0);
    expect(
      await rows(`select role from memberships where society_id='${ticket}'`),
    ).toEqual([{ role: "admin" }]);
    await expect(rows(`select community_chat('${a}')`)).rejects.toThrow(
      /unavailable/,
    );
    await expect(
      rows(`select publish_pdf('${a}',null,'x','x',false,'x','x')`),
    ).rejects.toThrow(/unavailable/);
    expect(
      await rows(
        `select * from board_entries where society_id='${a}' and kind='Notice'`,
      ),
    ).toHaveLength(0);
    expect(
      await rows(`select * from vault_versions where society_id='${a}'`),
    ).toHaveLength(0);
    await as(1);
    await rows(`select community_chat('${b}')`);
    const declined = (await apply()).rows[0].ticket;
    await operator();
    await rows(
      `select platform_manage('${declined}','decline',null,'Check address')`,
    );
    await rows(`select platform_manage('${a}','chat',true)`);
    await as(1);
    expect(
      await rows(
        "select platform_access()->'application'->>'reason' as reason",
      ),
    ).toEqual([{ reason: "Check address" }]);
    await rows(`select community_chat('${a}')`);
    await db.exec("reset role");
    await db.exec(
      readFileSync("supabase/migrations/20261223000200_family.sql", "utf8"),
    );
    await db.exec("set role anon");
    await expect(rows(`select family_desk('${ticket}')`)).rejects.toThrow();
    await db.exec("set role authenticated");
    const family = async (op: string, details: object = {}, soc = ticket) =>
      (
        await db.query<{
          item: {
            eligible: boolean;
            delivery: string;
            family: { id: string; state: string }[];
            contacts: unknown[];
            contact: unknown;
          };
        }>("select family_desk($1,$2,$3) item", [
          soc,
          op,
          JSON.stringify(details),
        ])
      ).rows[0].item;
    await as(0);
    await db.exec(`insert into buildings values ('${ticket}','${ticket}','Blue');
      insert into flats values ('${ticket}','${ticket}','201'),('${ticket}','${ticket}','202');
      insert into memberships values ('${ticket}','${users[2]}','member'),('${ticket}','${users[1]}','committee');
      select assign_unit('${ticket}','${users[2]}','${ticket}','201');
      select set_residency('${ticket}','${users[2]}','owner',false,null)`);
    const relative = {
      name: "Aster",
      relation: "Sibling",
      email: "fresh@example.org",
      role: "admin",
      unit: "202",
    };
    await as(2);
    await expect(family("list", {}, b)).rejects.toThrow();
    await expect(family("contact", { phone: "oops" })).rejects.toThrow();
    await family("contact", {
      phone: "1234567890",
      emergency_name: "Oak",
      emergency_phone: "1234567891",
    });
    const request = (await family("request", relative)).family[0];
    await expect(family("request", relative)).rejects.toThrow();
    await expect(family("approve", request)).rejects.toThrow();
    await as(1);
    await expect(family("review")).rejects.toThrow();
    await expect(family("approve", request, b)).rejects.toThrow();
    expect((await family("list")).family).toHaveLength(0);
    await as(0);
    expect((await family("review")).contacts).toHaveLength(1);
    const invited = await family("approve", request);
    await expect(family("approve", request)).rejects.toThrow();
    await rows(`select invite_recipient('${ticket}','${invited.delivery}')`);
    await operator();
    await session("otp");
    expect(
      await rows(`select enter_workspace('${invited.delivery}') result`),
    ).toEqual([{ result: { password: true } }]);
    await session("password");
    await rows(`select enter_workspace('${invited.delivery}')`);
    expect(
      await rows(
        `select role,flat from memberships join member_units using(society_id,user_id) where society_id='${ticket}' and user_id=auth.uid()`,
      ),
    ).toEqual([{ role: "member", flat: "201" }]);
    expect((await family("list")).eligible).toBe(false);
    await expect(family("request", relative)).rejects.toThrow();
    await as(2);
    expect((await family("list")).family[0].state).toBe("Joined");
    expect((await family("contact", {})).contact).toBeNull();
    const another = (
      await family("request", { ...relative, email: "new@example.org" })
    ).family[0];
    await as(0);
    await family("approve", another);
    await rows(
      `select assign_unit('${ticket}','${users[2]}','${ticket}','202')`,
    );
    await rows(
      `select set_residency('${ticket}','${users[2]}','owner',true,null)`,
    );
    await as(2);
    expect((await family("list")).family[0].state).toBe("Cancelled");
    await expect(family("request", relative)).rejects.toThrow();
    await as(0);
    await rows(
      `select set_residency('${ticket}','${users[2]}','tenant',false,null)`,
    );
    await as(2);
    const sibling = { ...relative, email: "relative@example.org" };
    const pendingFamily = (await family("request", sibling)).family[0];
    await family("cancel", pendingFamily);
    await as(0);
    await expect(family("approve", pendingFamily)).rejects.toThrow();
    await as(2);
    const resubmitted = (await family("request", sibling)).family[0];
    await as(0);
    await family("decline", resubmitted);
    await as(2);
    expect((await family("list")).family[0].state).toBe("Declined");
    await expect(rows("select * from private.contact_cards")).rejects.toThrow();
    await expect(
      rows("select * from private.family_requests"),
    ).rejects.toThrow();
    await db.exec("reset role");
    await db.exec(
      readFileSync("supabase/migrations/20261223000300_complaints.sql", "utf8"),
    );
    await db.exec("set role anon");
    await expect(rows(`select complaint_desk('${ticket}')`)).rejects.toThrow();
    await db.exec("set role authenticated");
    const issue = async <T = string>(
      op: string,
      details: object = {},
      soc = ticket,
    ) =>
      (
        await db.query<{ result: T }>(
          "select complaint_desk($1,$2,$3) result",
          [soc, op, JSON.stringify(details)],
        )
      ).rows[0].result;
    const draft = {
      title: "Test leak",
      category: "Plumbing",
      place: "Lobby",
      body: "Private test",
      priority: "Urgent",
    };
    await as(2);
    await expect(
      issue("create", { ...draft, photo: "AAAAAAAAAAAAAAAA" }),
    ).rejects.toThrow();
    const photo = "/9j/AAAAAAAAAP/Z";
    const issueId = await issue("create", {
      ...draft,
      photo,
      assignee: users[2],
    });
    const ref = { id: issueId };
    expect((await issue<{ tickets: unknown[] }>("list")).tickets).toHaveLength(
      1,
    );
    await expect(issue("start", ref)).rejects.toThrow();
    await expect(
      issue("assign", { ...ref, assignee: users[1] }),
    ).rejects.toThrow();
    await operator();
    await expect(issue("read", ref)).rejects.toThrow();
    await as(1);
    await expect(issue("read", ref)).rejects.toThrow();
    await expect(issue("read", ref, b)).rejects.toThrow();
    await as(0);
    const alertResult = await db.query<{
      item: { items: { id: string; kind: string }[] };
    }>("select alert_inbox($1) item", [ticket]);
    const alert = alertResult.rows[0].item.items.find(
      (x) => x.kind === "complaint",
    );
    expect(alert).toBeTruthy();
    expect(JSON.stringify(alert)).not.toContain("Test leak");
    expect(await issue("locate", { id: alert!.id })).toBe(issueId);
    expect((await issue<{ staff: unknown[] }>("list")).staff).toHaveLength(2);
    await expect(
      issue("assign", { ...ref, assignee: users[2] }),
    ).rejects.toThrow();
    await expect(
      issue("assign", { ...ref, assignee: users[3] }),
    ).rejects.toThrow();
    await issue("assign", { ...ref, assignee: users[1] });
    await as(1);
    await issue("start", ref);
    await issue("comment", { ...ref, note: "Checking" });
    await expect(issue("resolve", ref)).rejects.toThrow();
    await issue("resolve", { ...ref, note: "Fixed" });
    await expect(issue("reopen", { ...ref, note: "Again" })).rejects.toThrow();
    await as(2);
    await issue("reopen", { ...ref, note: "Still leaking" });
    const record = await issue<{ photo: string; events: unknown[] }>(
      "read",
      ref,
    );
    expect(record.events).toHaveLength(6);
    expect(record.photo).toBe(photo);
    await expect(rows("select * from private.ticket_photos")).rejects.toThrow();
    await as(0);
    await issue("assign", { ...ref, assignee: users[0] });
    await as(1);
    await expect(issue("read", ref)).rejects.toThrow();
    await operator();
    await rows(`select platform_manage('${ticket}','complaints',false)`);
    await as(2);
    await expect(issue("list")).rejects.toThrow(/unavailable/);
    await issue("list", {}, a);
    await db.exec("reset role");
    await db.exec(
      readFileSync("supabase/migrations/20261225000100_parking.sql", "utf8"),
    );
    await db.exec("set role anon");
    await expect(
      rows("select parking_desk('" + ticket + "')"),
    ).rejects.toThrow();
    await db.exec("set role authenticated");
    {
      const park = async (op: string, details: object = {}, soc = ticket) =>
        (
          await db.query<{ result: string }>(
            "select parking_desk($1,$2,$3) result",
            [soc, op, JSON.stringify(details)],
          )
        ).rows[0].result;
      await as(0);
      const slot = await park("add", { label: "P1" }),
        guest = await park("add", { label: "V1", visitor: true }),
        flat = { wing: ticket, unit: "202" };
      await expect(
        park("assign", { slot, wing: a, unit: "201" }),
      ).rejects.toThrow();
      await park("assign", { slot, ...flat });
      await as(2);
      const car = { plate: "TEST 1234", wheels: 4 };
      const entry = await park("register", { ...car, ...flat });
      await expect(park("register", car)).rejects.toThrow();
      await expect(park("add", { label: "X" })).rejects.toThrow();
      await expect(park("park", { entry, slot: guest })).rejects.toThrow();
      await expect(park("park", { entry, slot }, a)).rejects.toThrow();
      await park("park", { entry, slot });
      const bike = await park("register", { plate: "BIKE01", wheels: 2 });
      await expect(park("park", { entry: bike, slot })).rejects.toThrow();
      await expect(
        park("visit", { slot: guest, ...flat, ...car }),
      ).rejects.toThrow();
      await as(0);
      await expect(park("release", { slot })).rejects.toThrow();
      expect(JSON.stringify(await park("list"))).toContain("tenant");
      await as(1);
      expect(JSON.stringify(await park("list"))).not.toContain("TEST1234");
      await expect(park("leave", { entry })).rejects.toThrow();
      await expect(park("release", { slot })).rejects.toThrow();
      await park("visit", { slot: guest, ...flat, plate: "DEMO01", wheels: 2 });
      const visitor = JSON.parse(JSON.stringify(await park("list")))
        .vehicles[0];
      const parkingAlert = await park("report", {
        slot,
        reason: "Blocked access",
      });
      await as(2);
      expect(await park("locate", { id: parkingAlert })).toBe(true);
      await expect(park("checkout", { entry: visitor.id })).rejects.toThrow();
      await park("leave", { entry });
      await park("remove", { entry });
      await expect(
        rows("select * from private.parking_entries"),
      ).rejects.toThrow();
      await as(1);
      await park("checkout", { entry: visitor.id });
      await as(0);
      await park("release", { slot });
      await operator();
      await rows("select platform_manage('" + ticket + "','parking',false)");
      await as(2);
      await expect(park("list")).rejects.toThrow(/unavailable/);
      await park("list", {}, a);
      await db.exec("reset role");
      await db.exec(
        readFileSync(
          "supabase/migrations/20261225000200_operations.sql",
          "utf8",
        ),
      );
      await db.exec("set role anon");
      await expect(
        rows("select society_ops('" + ticket + "','list')"),
      ).rejects.toThrow();
      await db.exec("set role authenticated");
      const ops = async (
        kind: string,
        op: string,
        extra: object = {},
        soc = ticket,
      ) =>
        (
          await db.query<{ result: unknown }>(
            "select society_ops($1,$2,$3) result",
            [soc, op, JSON.stringify({ kind, ...extra })],
          )
        ).rows[0].result;
      const base = { title: "Demo", note: "Lobby", ...flat };
      await expect(ops("gate", "create", base)).rejects.toThrow();
      await as(1);
      const visitorRef = { id: await ops("gate", "create", base) };
      await expect(ops("gate", "Entered", visitorRef)).rejects.toThrow();
      await expect(ops("gate", "Approved", visitorRef)).rejects.toThrow();
      await as(2);
      await expect(ops("gate", "Approved", visitorRef, a)).rejects.toThrow();
      await ops("gate", "Approved", visitorRef);
      await expect(ops("gate", "Entered", visitorRef)).rejects.toThrow();
      await as(1);
      await ops("gate", "Entered", visitorRef);
      await ops("gate", "Exited", visitorRef);
      await expect(ops("gate", "Entered", visitorRef)).rejects.toThrow();
      const bill = { ...base, due: "2032-01-10", amount: "1250.50" };
      await expect(ops("billing", "create", bill)).rejects.toThrow();
      await as(0);
      const invoice = { id: await ops("billing", "create", bill) };
      await expect(ops("billing", "create", bill)).rejects.toThrow();
      await expect(ops("billing", "Paid", invoice)).rejects.toThrow();
      await as(2);
      expect(JSON.stringify(await ops("billing", "list"))).not.toContain(
        "1250",
      );
      await expect(
        ops("billing", "Paid", { ...invoice, receipt: "R1" }),
      ).rejects.toThrow();
      await as(0);
      await rows(
        "select set_residency('" +
          ticket +
          "','" +
          users[2] +
          "','owner',false,null)",
      );
      await ops("billing", "Paid", { ...invoice, receipt: "R1" });
      await as(2);
      expect(JSON.stringify(await ops("billing", "list"))).toContain("R1");
      await as(1);
      const eventRef = {
        id: await ops("events", "create", {
          ...base,
          starts: "2099-10-01T10:00Z",
        }),
      };
      const fault = {
        id: await ops("outages", "create", {
          ...base,
          starts: "2026-10-01T01:00Z",
          ends: "2026-10-01T02:00Z",
        }),
      };
      await as(2);
      await ops("events", "rsvp", { ...eventRef, answer: "Yes" });
      await ops("events", "rsvp", { ...eventRef, answer: "Maybe" });
      expect(JSON.stringify(await ops("events", "list"))).toContain(
        '"Maybe":1',
      );
      await expect(ops("outages", "Restored", fault)).rejects.toThrow();
      await as(1);
      await ops("outages", "Restored", fault);
      await ops("events", "Cancelled", eventRef);
      await expect(
        ops("events", "rsvp", { ...eventRef, answer: "Yes" }),
      ).rejects.toThrow();
      await operator();
      for (const k of ["gate", "events", "billing", "outages"]) {
        await rows(
          "select platform_manage('" + ticket + "','" + k + "',false)",
        );
        await expect(ops(k, "list")).rejects.toThrow(/unavailable/);
      }
      await as(2);
      await ops("events", "list", {}, a);
      await db.exec("reset role");
      await db.exec(
        readFileSync("supabase/migrations/20261228000100_accounts.sql", "utf8"),
      );
      await db.exec("set role anon");
      await expect(
        rows("select society_accounts('" + ticket + "','report')"),
      ).rejects.toThrow();
      await db.exec("set role authenticated");
      const today = new Date().toLocaleDateString("sv-SE", {
          timeZone: "Asia/Kolkata",
        }),
        month = today.slice(0, 7);
      type Report = {
        income: number;
        expense: number;
        budget: number;
        ledger: { id: string; reason: string | null }[];
        receipts: unknown[];
      };
      const book = async <T = Report>(
        op = "report",
        extra: object = {},
        soc = ticket,
      ) =>
        (
          await db.query<{ result: T }>(
            "select society_accounts($1,$2,$3) result",
            [soc, op, JSON.stringify({ month, ...extra })],
          )
        ).rows[0].result;
      const cost = {
        category: "Repairs",
        amount: "450.35",
        reference: "FICTION-1",
        memo: "Test repair",
        posted: today,
      };
      await expect(book("Expense", cost)).rejects.toThrow();
      expect((await book()).receipts).toEqual([]);
      await operator();
      await rows("select platform_manage('" + ticket + "','billing',true)");
      await as(2);
      expect((await book()).receipts).toHaveLength(1);
      await as(1);
      await expect(book("Budget", cost)).rejects.toThrow();
      expect((await book()).receipts).toEqual([]);
      await as(0);
      await expect(
        book("Income", { ...cost, category: "Maintenance" }),
      ).rejects.toThrow();
      await expect(
        book("Expense", { ...cost, amount: "-1" }),
      ).rejects.toThrow();
      const voucher = await book<string>("Expense", cost);
      await expect(book("Expense", cost)).rejects.toThrow();
      await book("Income", {
        ...cost,
        category: "Interest",
        amount: "100",
        reference: "FICTION-2",
      });
      await book("Budget", cost);
      await book("Budget", { ...cost, amount: "500" });
      expect(await book()).toMatchObject({
        income: 1350.5,
        expense: 450.35,
        budget: 500,
      });
      expect((await book("report", { period: "annual" })).budget).toBe(500);
      await as(2);
      expect(await book()).toMatchObject({ income: 1350.5, ledger: [] });
      expect(JSON.stringify(await book())).not.toContain("Test repair");
      await expect(
        book("void", { id: voucher, reason: "x" }),
      ).rejects.toThrow();
      expect((await book("report", {}, a)).income).toBe(0);
      await expect(
        rows("select * from private.cash_entries"),
      ).rejects.toThrow();
      await as(0);
      await expect(book("void", { id: voucher })).rejects.toThrow();
      await book("void", { id: voucher, reason: "Duplicate" });
      expect((await book()).expense).toBe(0);
      expect((await book()).ledger.find((x) => x.id === voucher)?.reason).toBe(
        "Duplicate",
      );
      await operator();
      await rows("select platform_manage('" + ticket + "','accounts',false)");
      await as(2);
      await expect(book()).rejects.toThrow(/unavailable/);
      await book("report", {}, a);
      await db.exec(
        "reset role;create role service_role;create schema cron;create function cron.schedule(text,text,text) returns void language sql as 'select null::void'",
      );
      await db.exec(
        readFileSync("supabase/migrations/20261228000200_payments.sql", "utf8"),
      );
      await db.exec("set role authenticated");
      await as(0);
      const online = await ops("billing", "create", {
        ...bill,
        title: "Online sample",
        due: today,
      });
      const statusPay = () =>
        rows(
          "select payment_access('" + ticket + "','" + online + "') enabled",
        );
      const settle = (op: string, amount = 125050) =>
        rows(
          "select provider_payment('" +
            ticket +
            "','" +
            online +
            "','" +
            op +
            "','" +
            users[2] +
            "','plink_Demo'," +
            amount +
            ")",
        );
      await as(2);
      expect((await statusPay())[0]).toEqual({ enabled: false });
      await expect(settle("settle")).rejects.toThrow();
      await db.exec(
        "reset role;insert into private.payment_merchants values('" +
          ticket +
          "');select private.remind_bills();select private.remind_bills()",
      );
      expect(
        await rows(
          "select count(*)::int n from private.alerts where summary='Due today' and recipient='" +
            users[2] +
            "'",
        ),
      ).toEqual([{ n: 1 }]);
      await db.exec("set role authenticated");
      expect((await statusPay())[0]).toEqual({ enabled: true });
      await as(1);
      expect((await statusPay())[0]).toEqual({ enabled: false });
      await db.exec("set role service_role");
      await settle("reserve");
      await expect(settle("settle", 1)).rejects.toThrow();
      await settle("bind");
      await db.exec("set role authenticated");
      await as(0);
      await expect(
        ops("billing", "Paid", { id: online, receipt: "test" }),
      ).rejects.toThrow();
      await db.exec("set role service_role");
      await settle("settle");
      await settle("settle");
      await db.exec("reset role");
      expect(
        await rows(
          "select count(*)::int n from private.operation_history where item='" +
            online +
            "' and action='Paid'",
        ),
      ).toEqual([{ n: 1 }]);
      await db.exec("set role authenticated");
      await db.exec("reset role");
      await db.exec(
        readFileSync("supabase/migrations/20261228000300_guards.sql", "utf8"),
      );
      const guardId = "00000000-0000-4000-8000-000000000099";
      await db.exec(
        "insert into auth.users(id,email,email_confirmed_at,encrypted_password) values('" +
          guardId +
          "','gate@example.org',now(),null); update auth.users set encrypted_password='fixture' where id='" +
          guardId +
          "';set role authenticated",
      );
      const duty = () => db.exec("set request.uid='" + guardId + "'");
      const gate = async <T = unknown>(
        op: string,
        details: object = {},
        soc = ticket,
      ) =>
        (
          await db.query<{ result: T }>("select guard_desk($1,$2,$3) result", [
            op,
            soc,
            JSON.stringify(details),
          ])
        ).rows[0].result;
      await as(0);
      await expect(gate("list")).rejects.toThrow(/Gate unavailable/);
      await operator();
      await rows("select platform_manage('" + ticket + "','gate',true)");
      await as(0);
      const token = await gate("invite", {
        label: "Day shift",
        email: "gate@example.org",
      });
      const team = (await gate<{ team: { id: string }[] }>("list")).team[0].id;
      await as(2);
      await expect(gate("claim", { token })).rejects.toThrow();
      await expect(gate("invite", {})).rejects.toThrow();
      await gate("pass", { label: "Guest" });
      const pass = (await gate<{ items: { code: string }[] }>("list")).items[0]
        .code;
      await duty();
      await expect(gate("list")).rejects.toThrow();
      await gate("claim", { token });
      await expect(gate("claim", { token })).rejects.toThrow();
      await expect(ops("billing", "list")).rejects.toThrow();
      await expect(ops("events", "list")).rejects.toThrow();
      await expect(ops("gate", "list", {}, a)).rejects.toThrow();
      const arrival = { id: await ops("gate", "create", base) };
      await expect(ops("gate", "Approved", arrival)).rejects.toThrow();
      await expect(gate("invite", {})).rejects.toThrow();
      await gate("check", { code: pass });
      await gate("admit", { code: pass });
      await expect(gate("admit", { code: pass })).rejects.toThrow();
      await gate("parcel", { ...flat, label: "Package" });
      await gate("alert", { label: "Fire" });
      await expect(gate("alert", { label: "Fire" })).rejects.toThrow();
      await as(2);
      await ops("gate", "Approved", arrival);
      const parcel = (
        await gate<{ items: { id: string; kind: string }[] }>("list")
      ).items.find((x) => x.kind === "parcel")!;
      await gate("collect", { id: parcel.id });
      await expect(gate("collect", { id: parcel.id })).rejects.toThrow();
      await duty();
      await ops("gate", "Entered", arrival);
      await ops("gate", "Exited", arrival);
      await as(0);
      await gate("revoke", { id: team });
      await duty();
      await expect(ops("gate", "list")).rejects.toThrow();
      await expect(gate("list")).rejects.toThrow();
      await db.exec("reset role");
      await db.exec(
        readFileSync(
          "supabase/migrations/20261228000400_amenities.sql",
          "utf8",
        ),
      );
      await db.exec("set role authenticated");
      const amen = async (op: string, details: object = {}, soc = ticket) =>
        (
          await db.query<{ result: unknown }>(
            "select amenity_desk($1,$2,$3) result",
            [soc, op, JSON.stringify(details)],
          )
        ).rows[0].result;
      await expect(amen("list")).rejects.toThrow();
      await as(0);
      const venue = await amen("add", {
        label: "Hall",
        capacity: 12,
        start: "08:00",
        end: "21:00",
      });
      const slotDraft = {
        venue,
        day: new Date(Date.now() + 172800000).toISOString().slice(0, 10),
        start: "10:00",
        end: "11:00",
        purpose: "Private booking",
        people: 4,
      };
      await as(2);
      await expect(amen("book", slotDraft, a)).rejects.toThrow();
      await expect(
        amen("book", { ...slotDraft, people: 13 }),
      ).rejects.toThrow();
      await expect(
        amen("book", { ...slotDraft, start: "06:00" }),
      ).rejects.toThrow();
      const bookingId = await amen("book", slotDraft);
      await as(1);
      await expect(amen("toggle", { venue })).rejects.toThrow();
      expect(JSON.stringify(await amen("list"))).not.toContain(
        "Private booking",
      );
      await expect(amen("cancel", { id: bookingId })).rejects.toThrow();
      await expect(
        amen("book", { ...slotDraft, start: "09:00", end: "10:30" }),
      ).rejects.toThrow();
      await amen("book", { ...slotDraft, start: "11:00", end: "12:00" });
      await as(2);
      await amen("cancel", { id: bookingId });
      await amen("book", slotDraft);
      await as(0);
      await amen("toggle", { venue });
      await expect(
        amen("book", { ...slotDraft, start: "14:00", end: "15:00" }),
      ).rejects.toThrow();
      await operator();
      await rows("select platform_manage('" + ticket + "','amenities',false)");
      await as(2);
      await expect(amen("list")).rejects.toThrow();
      await amen("list", {}, a);
      await db.exec("reset role");
      await db.exec(
        readFileSync(
          "supabase/migrations/20261228000500_staff_safety.sql",
          "utf8",
        ),
      );
      await db.exec("set role authenticated");
      const service = async <T = unknown>(
        kind: string,
        op: string,
        extra: object = {},
        soc = ticket,
      ) =>
        (
          await db.query<{ result: T }>(
            "select resident_services($1,$2,$3) result",
            [soc, op, JSON.stringify({ kind, ...extra })],
          )
        ).rows[0].result;
      type StaffList = {
        staff: { id: string; flat: string; visits: unknown[] }[];
      };
      await as(2);
      await service("helpers", "add", {
        label: "Sample aide",
        job: "Cook",
        unit: "201",
      });
      const teamRow = (await service<StaffList>("helpers", "list")).staff[0];
      expect(teamRow.flat).toContain("202");
      const aid = { id: teamRow.id };
      await expect(service("helpers", "approve", aid)).rejects.toThrow();
      await expect(service("helpers", "in", aid)).rejects.toThrow();
      await service("safety", "contact", {
        label: "Private person",
        phone: "0000000000",
      });
      await service("safety", "raise", {
        place: "Test courtyard",
        category: "Other",
      });
      const callRef = {
        id: (await service<{ calls: { id: string }[] }>("safety", "list"))
          .calls[0].id,
      };
      await expect(
        service("safety", "raise", { place: "Test", category: "Other" }),
      ).rejects.toThrow();
      await expect(service("safety", "take", callRef, a)).rejects.toThrow();
      await as(1);
      expect((await service<StaffList>("helpers", "list")).staff).toEqual([]);
      expect(JSON.stringify(await service("safety", "list"))).not.toContain(
        "Private person",
      );
      await as(0);
      await service("helpers", "approve", aid);
      const secondToken = await gate("invite", {
        label: "Guard",
        email: "gate@example.org",
      });
      await duty();
      await gate("claim", { token: secondToken });
      await service("helpers", "in", aid);
      await expect(service("helpers", "in", aid)).rejects.toThrow();
      await expect(service("helpers", "remove", aid)).rejects.toThrow();
      await service("helpers", "out", aid);
      await service("safety", "take", callRef);
      await expect(
        service("safety", "raise", { place: "Test", category: "Other" }),
      ).rejects.toThrow();
      await as(2);
      expect(
        (await service<StaffList>("helpers", "list")).staff[0].visits,
      ).toHaveLength(1);
      await service("helpers", "remove", aid);
      await service("safety", "close", callRef);
      await expect(
        rows("select * from private.trusted_numbers"),
      ).rejects.toThrow();
      await operator();
      for (const mod of ["helpers", "safety"]) {
        await rows(
          "select platform_manage('" + ticket + "','" + mod + "',false)",
        );
        await expect(service(mod, "list")).rejects.toThrow();
      }
    }
  } finally {
    await db.close();
  }
}, 150000);
