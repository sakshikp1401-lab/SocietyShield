// @vitest-environment jsdom
import {cleanup,render,screen} from "@testing-library/react"
import {afterEach,test,expect} from "vitest"
import {expiry} from "../src/Agreements"
import {Brand} from "../src/Brand"
import {pageFromUrl} from "../src/WorkspaceNav"
afterEach(cleanup)
test("logo goes home for the current session",()=>{
 const view=render(<Brand signedIn/>)
 expect(screen.getByRole("link").getAttribute("href")).toBe("?page=home")
 view.rerender(<Brand/>)
 expect(screen.getByRole("link").getAttribute("href")).toBe("?home")
})
test("chat has its own page",()=>{
 history.replaceState(null,"","?page=chat")
 expect(pageFromUrl()).toBe("chat")
})
test("agreement periods suggest an inclusive last day and handle uneven months",()=>{
 expect(expiry("2026-01-01",12)).toBe("2026-12-31")
 expect(expiry("2024-02-29",12)).toBe("2025-02-28")
 expect(expiry("2026-01-31",1)).toBe("2026-02-28")
 expect(expiry("2026-03-15",36)).toBe("2029-03-14")
 expect(expiry("2026-03-15",0)).toBe("")
})
