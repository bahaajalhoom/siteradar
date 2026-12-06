import {describe,it,expect} from 'vitest';
import {auditForWorkspaceRoute,parseWorkspaceRoute,safeReturnPath,workspaceHref} from './workspace-routes';
describe('workspace URLs',()=>{
 it('maps real project, audit, settings and resource URLs',()=>{expect(parseWorkspaceRoute(['projects','p1','keywords'])).toEqual({scope:'project',resourceId:'p1',view:'Keywords'});expect(parseWorkspaceRoute(['audits','a1','pages','page1'])?.detailId).toBe('page1');expect(parseWorkspaceRoute(['settings','integrations'])?.view).toBe('Integrations');expect(workspaceHref('Pages',{auditId:'a1'})).toBe('/app/audits/a1/pages');expect(workspaceHref('Keywords',{scope:'project',projectId:'p1',auditId:'a1'})).toBe('/app/projects/p1/keywords');});
 it('rejects unknown routes and unsafe return destinations',()=>{expect(parseWorkspaceRoute(['audits','a1','not-a-view'])).toBeNull();expect(parseWorkspaceRoute(['settings','anything'])).toBeNull();for(const input of ['https://attacker.example','//attacker.example','/application','/app/../../outside','/app\\..\\outside'])expect(safeReturnPath(input)).toBe('/app');expect(safeReturnPath('/app/audits/a1/keywords')).toBe('/app/audits/a1/keywords');});
 it('keeps a known pricing plan through sign-in without preserving arbitrary query values', () => {
   expect(safeReturnPath('/pricing/?plan=pro_max&checkout=complete')).toBe('/pricing/?plan=pro_max');
   expect(safeReturnPath('/pricing?plan=other')).toBe('/pricing/');
   expect(safeReturnPath('/pricing/../outside')).toBe('/app');
 });
 it('returns admins to the requested report after sign-in', () => {
   expect(safeReturnPath('/admin-ahm?audit=a1')).toBe('/admin-ahm/?audit=a1');
   expect(safeReturnPath('/admin-ahm/../../outside')).toBe('/app');
   expect(safeReturnPath('/admin-ahm-other')).toBe('/app');
 });
});

it('keeps client access and monitoring on the project settings route', () => {
  expect(workspaceHref('Project settings', { scope: 'audit', auditId: 'a1', projectId: 'p1' })).toBe('/app/projects/p1/settings');
  expect(parseWorkspaceRoute(['projects', 'p1', 'settings'])).toEqual({ scope: 'project', view: 'Project settings', resourceId: 'p1' });
  expect(parseWorkspaceRoute(['audits', 'a1', 'settings'])).toBeNull();
});

it("selects an explicit audit independently of history recency and never substitutes another report", () => {
  const history=[{id:"new",projectId:"project"},{id:"old",projectId:"project"}];
  expect(auditForWorkspaceRoute(history,{scope:"audit",resourceId:"old"})).toEqual(history[1]);
  expect(auditForWorkspaceRoute(history,{scope:"audit",resourceId:"missing"})).toBeUndefined();
  expect(auditForWorkspaceRoute(history,{scope:"project",resourceId:"project"})).toEqual(history[0]);
  expect(auditForWorkspaceRoute(history,{scope:"workspace"})).toEqual(history[0]);
});
