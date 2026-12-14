
import test from 'node:test';import assert from 'node:assert/strict';import {validateStep,registrationPayload,nameInput,studentIdInput,phoneInput} from '../public/js/registration-validation.js';
const refs={programme:['CS230','Other'],semester:['Semester 2'],ai_interest:['AI']};const d={fullName:'Test student',studentId:'2026123456',email:'2026123456@student.uitm.edu.my',phoneNumber:'0123456789',program:'CS230',semester:'Semester 2',aiInterest:'AI',expectation:'Learn practical AI skills',contribution:'Help run AI workshops',consent:true,profilePhoto:{contentType:'image/jpeg',base64:'/9j/AAAAAAAAAP/Z'}};
test('valid registration passes all steps',()=>{for(let i=0;i<3;i++)assert.equal(validateStep(i,d,refs),null)});
test('name, student ID, mismatched email and phone rejected',()=>{for(const [k,v] of [['fullName','Test 123'],['studentId','1234'],['email','2026123457@student.uitm.edu.my'],['phoneNumber','123']])assert.equal(validateStep(0,{...d,[k]:v},refs)[0],k)});
test('reference options and consent enforced',()=>{assert.equal(validateStep(1,{...d,program:'XX'},refs)[0],'program');assert.equal(validateStep(1,{...d,program:'Other',other:'bad'},refs)[0],'other');assert.equal(validateStep(2,{...d,consent:false},refs)[0],'consent')});
test('payload normalization and private backend contract',()=>{const p=registrationPayload({...d,program:'Other',other:'cs999 - sample'});assert.equal(p.fullName,'TEST STUDENT');assert.equal(p.phoneNumber,'+60123456789');assert.equal(p.program,'CS999 - SAMPLE');assert.equal('other' in p,false)});

test('live name constraint preserves a trailing space while typing and converts to uppercase',()=>{assert.equal(nameInput('ali bin '),'ALI BIN ');assert.equal(nameInput('a1li@  bin'),'ALI BIN');assert.equal(nameInput('Nur élan'),'NUR ÉLAN')});
test('student ID digits only and ten-digit maximum',()=>{assert.equal(studentIdInput('20a26-123456789'),'2026123456')});
test('phone constraint strips letters and separators but preserves valid Malaysian prefixes',()=>{assert.equal(phoneInput('abc012-345 6789'),'012-3456789');assert.equal(phoneInput('+60 11 1234 5678x'),'011-12345678');assert.equal(phoneInput('01234567899999'),'012-3456789');assert.equal(validateStep(0,{...d,phoneNumber:'012abc3456789'},refs)[0],'phoneNumber')});

test('required photo and optional public consent',()=>{assert.equal(validateStep(0,{...d,profilePhoto:null},refs)[0],'profilePhoto');assert.equal(registrationPayload(d).publicPhotoConsent,false)});
