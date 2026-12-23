import test from "node:test";
import assert from "node:assert/strict";
import {parseQuery, matches} from "../directory/gleif.mjs";

test("the homepage example requests 100 unrestricted South African companies", () => {
  assert.deepEqual(parseQuery("100 local sa business for leads"),{limit:100,terms:[]});
});
test("name and province filters narrow the result, independently of case and accents", () => {
  const row = {name:"Café Solar", province:"Gauteng", lei:"TEST", registration:"", city:"Johannesburg"};
  const query = parseQuery("5 solar companies in Gauteng");
  assert.equal(query.limit,5);
  assert.ok(matches(row,query.terms));
  assert.ok(matches(row,["cafe"]));
  assert.ok(!matches(row,["mining"]));
});
test("unsupported result counts do not silently expand the search", () => {
  assert.throws(()=>parseQuery("0 companies"));
  assert.throws(()=>parseQuery("501 leads"));
});
