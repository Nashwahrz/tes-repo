<?php

namespace App\Http\Requests;

use App\Models\Dealer;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class GenerateKwitansiNumberRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'fk_dealer' => ['required', 'integer', Rule::exists(Dealer::class, 'id')],
            'jumlah'    => ['required', 'integer', 'min:1', 'max:5000'],
        ];
    }

    public function messages(): array
    {
        return [
            'fk_dealer.required' => 'Dealer wajib dipilih.',
            'fk_dealer.exists'   => 'Data dealer tidak ditemukan.',
            'jumlah.required'    => 'Jumlah nomor kwitansi wajib diisi.',
            'jumlah.integer'     => 'Jumlah nomor kwitansi harus berupa angka.',
            'jumlah.min'         => 'Jumlah nomor kwitansi minimal 1.',
            'jumlah.max'         => 'Jumlah nomor kwitansi maksimal 5000 per proses.',
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        if (! $this->expectsJson()) {
            parent::failedValidation($validator);
        }

        throw new HttpResponseException(response()->json([
            'success' => false,
            'message' => 'Data generate nomor kwitansi tidak valid.',
            'errors'  => $validator->errors(),
        ], 422));
    }
}
