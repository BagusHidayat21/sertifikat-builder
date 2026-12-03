import { describe, expect, it } from "vitest";
import { changedAccountDetails, normalizeAccountDetails, validateAccountDetails } from "./service";

describe("normalizeAccountDetails", () => {
  it("trims the name and lower-cases the username", () => {
    expect(normalizeAccountDetails({ fullName: "  Sari Dewi ", username: " Sari_01 " })).toEqual({
      fullName: "Sari Dewi",
      username: "sari_01",
    });
  });
});

describe("validateAccountDetails", () => {
  it("accepts a name with an empty username", () => {
    expect(validateAccountDetails({ fullName: "Sari", username: "" })).toEqual({});
  });

  it("asks for a name of at least two characters", () => {
    expect(validateAccountDetails({ fullName: " S ", username: "" }).fullName).toBe(
      "app.account.error.nameShort",
    );
  });

  it("rejects a name over 100 characters", () => {
    expect(validateAccountDetails({ fullName: "a".repeat(101), username: "" }).fullName).toBe(
      "app.account.error.nameLong",
    );
  });

  it("checks the username length and characters", () => {
    expect(validateAccountDetails({ fullName: "Sari", username: "ab" }).username).toBe(
      "app.account.error.usernameShort",
    );
    expect(validateAccountDetails({ fullName: "Sari", username: "a".repeat(51) }).username).toBe(
      "app.account.error.usernameLong",
    );
    expect(validateAccountDetails({ fullName: "Sari", username: "sari dewi" }).username).toBe(
      "app.account.error.usernameChars",
    );
    expect(validateAccountDetails({ fullName: "Sari", username: "Sari_01" })).toEqual({});
  });
});

describe("changedAccountDetails", () => {
  const saved = { fullName: "Sari Dewi", username: "sari" };

  it("sends nothing when only spacing or case changed", () => {
    expect(changedAccountDetails(saved, { fullName: " Sari Dewi ", username: "SARI" })).toEqual({});
  });

  it("sends only the fields that changed", () => {
    expect(changedAccountDetails(saved, { fullName: "Sari D.", username: "sari" })).toEqual({
      full_name: "Sari D.",
    });
    expect(changedAccountDetails(saved, { fullName: "Sari Dewi", username: "sari_d" })).toEqual({
      username: "sari_d",
    });
  });

  it("does not clear a saved username", () => {
    expect(changedAccountDetails(saved, { fullName: "Sari Dewi", username: "" })).toEqual({});
  });
});
