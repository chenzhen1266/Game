'use strict';

// Explicit editorial coding of the ACTION in each choice, independent of vectors
// and of the choice letter. o=express/listen, b=consent/boundary, p=concrete plan,
// r=repair, t=trial/review, s=space, u=unresolved issue, x=decline a relationship.
const rows = {
  L1_S1_Q1: 'o p u o,s', L1_S1_Q2: 'p p,r o u',
  L1_S2_Q1: 'o s u o', L1_S2_Q2: 'o,p u p r,s',
  L1_S3_Q1: 'o,p t s,u b,p', L1_S3_Q2: 'b,p b o b,p',
  L1_S4_Q1: 'p p,r b r', L1_S4_Q2: 'o,p o s p',
  L1_S5_Q1: 'o,r,p o,r s r,p', L1_S5_Q2: 'o,b o b,p s,b',
  L1_S6_Q1: 'p p s,u p,t', L1_S6_Q2: 'p p,t u p,t',
  L2_S1_Q1: 'o o o s', L2_S1_Q2: 'o,b b o o',
  L2_S2_Q1: 'o o,r b o', L2_S2_Q2: 'o,b b b,p b,s',
  L2_S3_Q1: 'b,p o s b,p', L2_S3_Q2: 'b,p b,s o b',
  L2_S4_Q1: 'o,r r u b,p', L2_S4_Q2: 'b,p p b s,t',
  L2_S5_Q1: 'o,r p u o,r', L2_S5_Q2: 'b,r r b o,r',
  L2_S6_Q1: 'p,t b,p s p,t', L2_S6_Q2: 'b,p p u b,p',
  L3_S1_Q1: 'o s o o', L3_S1_Q2: 'o b b o',
  L3_S2_Q1: 'o b o,b p', L3_S2_Q2: 'b b o b,p',
  L3_S3_Q1: 'o,p b,p s,u o,b', L3_S3_Q2: 'b,p b o b',
  L3_S4_Q1: 'p b,p b b,p', L3_S4_Q2: 'o b s b',
  L3_S5_Q1: 'b,p o,b o p', L3_S5_Q2: 'o,p b b b,p',
  L3_S6_Q1: 'p o,p s,u t,p', L3_S6_Q2: 'b,p p p b,p',
  L4_S1_Q1: 'o s o o,b', L4_S1_Q2: 'o o b s,b',
  L4_S2_Q1: 'o,p b o s', L4_S2_Q2: 'o b,s b b,s',
  L4_S3_Q1: 'b,p b,p s,u x,b', L4_S3_Q2: 'p,t p s b,p',
  L4_S4_Q1: 'p,t p,t s,t b,s', L4_S4_Q2: 'o,p s p b',
  L4_S5_Q1: 'o,b b,s o b,s', L4_S5_Q2: 'b,o o o,b b,s',
  L4_S6_Q1: 'p,t p,t p b,s', L4_S6_Q2: 'b,p t b,o o',
  L5_S1_Q1: 'o o s b', L5_S1_Q2: 'o o s o',
  L5_S2_Q1: 'o o p o', L5_S2_Q2: 'o p s,u b,o',
  L5_S3_Q1: 'o,p b,o s,u b,p', L5_S3_Q2: 'p p b,s p',
  L5_S4_Q1: 'o,p p p b', L5_S4_Q2: 'o,p o p t,p',
  L5_S5_Q1: 'r,p o,r s b,r', L5_S5_Q2: 'b,p p u p',
  L5_S6_Q1: 'p p s,u p', L5_S6_Q2: 'b,p s,u u b,p',
  L6_S1_Q1: 'b o,b s o', L6_S1_Q2: 'o b s b,o',
  L6_S2_Q1: 'p o,p o o,b', L6_S2_Q2: 'o p o o',
  L6_S3_Q1: 'o,p t,p x b,o', L6_S3_Q2: 'o p b b,p',
  L6_S4_Q1: 'o,p p p b,p', L6_S4_Q2: 'p p,t b o,p',
  L6_S5_Q1: 'o,p o u o,p', L6_S5_Q2: 'b,p b b b,p',
  L6_S6_Q1: 'p p p t,p', L6_S6_Q2: 'p p t,p b,p'
};

const behaviors = {};
Object.keys(rows).forEach(id => {
  behaviors[id] = {};
  rows[id].split(' ').forEach((tags, index) => { behaviors[id]['ABCD'[index]] = tags.split(','); });
});
module.exports = behaviors;
