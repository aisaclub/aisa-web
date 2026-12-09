
import test from 'node:test';import assert from 'node:assert/strict';import {validateStep,registrationPayload} from '../public/js/registration-validation.js';
const refs={programme:['CS230','Other'],semester:['Semester 2'],ai_interest:['AI']};const d={fullName:'Test student',studentId:'2026123456',email:'2026123456@student.uitm.edu.my',phoneNumber:'0123456789',program:'CS230',semester:'Semester 2',aiInterest:'AI',consent:true};
test('valid registration passes all steps',()=>{for(let i=0;i<3;i++)assert.equal(validateStep(i,d,refs),null)});
test('name, student ID, mismatched email and phone rejected',()=>{for(const [k,v] of [['fullName','Test 123'],['studentId','1234'],['email','2026123457@student.uitm.edu.my'],['phoneNumber','123']])assert.equal(validateStep(0,{...d,[k]:v},refs)[0],k)});
test('reference options and consent enforced',()=>{assert.equal(validateStep(1,{...d,program:'XX'},refs)[0],'program');assert.equal(validateStep(1,{...d,program:'Other',other:'bad'},refs)[0],'other');assert.equal(validateStep(2,{...d,consent:false},refs)[0],'consent')});
test('payload normalization and private backend contract',()=>{const p=registrationPayload({...d,program:'Other',other:'cs999 - sample'});assert.equal(p.fullName,'TEST STUDENT');assert.equal(p.phoneNumber,'+60123456789');assert.equal(p.program,'CS999 - SAMPLE');assert.equal('other' in p,false)});
