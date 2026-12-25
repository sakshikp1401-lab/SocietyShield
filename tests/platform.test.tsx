// @vitest-environment jsdom
import { test, expect, vi, afterEach } from "vitest";
import { cleanup, render, fireEvent, screen, waitFor } from "@testing-library/react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Panel, Platform } from "../src/Platform";
afterEach(() => { cleanup(); vi.restoreAllMocks(); history.replaceState(null,"","/"); });
test("a resident with a pending application cannot open the platform route",async()=>{
 history.replaceState(null,"","/?platform=1");
 const rpc=vi.fn().mockResolvedValue({data:{operator:false,application:{state:"pending",name:"Oak"}}});
 render(<Platform db={{rpc} as unknown as SupabaseClient}>Workspace</Platform>);
 await screen.findByText(/Awaiting SocietyShield approval/);
 expect(screen.queryByText("Society management")).toBeNull();
 expect(rpc).toHaveBeenCalledTimes(1);
});
test("operator approves the chosen application and toggles the correct society",async()=>{
 const society={name:"Birch",id:"b",address:"Demo lane",members:1,flats:2,requested:["water"],modules:{chat:true,water:false,documents:true,announcements:true,redevelopment:false}};
 const data={requests:[{name:"Oak",id:"a",address:"North street",email:"test@example.org",submitted:"2026-01-01"}],societies:[society]};
 const rpc=vi.fn().mockResolvedValueOnce({data}).mockResolvedValue({data:{requests:[],societies:[society]}});
 vi.spyOn(window,"confirm").mockReturnValue(true);
 render(<Panel db={{rpc} as unknown as SupabaseClient}/>);
 fireEvent.click(await screen.findByText("Approve"));
 await screen.findByText("Society approved.");
 expect(rpc).toHaveBeenCalledWith("platform_manage",expect.objectContaining({target:"a",action:"approve"}));
 fireEvent.click(screen.getByRole("switch",{name:"Water sensors · Birch"}));
 await waitFor(()=>expect(rpc).toHaveBeenCalledWith("platform_manage",expect.objectContaining({target:"b",action:"water",enabled:true})));
 await screen.findByText("Module updated.");
});
